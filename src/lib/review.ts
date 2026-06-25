import fs from 'node:fs/promises';
import path from 'node:path';
import {z} from 'zod';
import {loadRuntimeConfig} from './config.js';
import {
  DEFAULT_AGENT_NAME,
  DEFAULT_MODEL,
  LAST_SCAN_JSON_FILE_NAME,
  LAST_SCAN_MARKDOWN_FILE_NAME,
  MAX_CHECK_EVIDENCE_ITEMS,
  MAX_CHECK_REMEDIATION_ITEMS,
  REVIEW_JSON_FILE_NAME,
  REVIEW_MARKDOWN_FILE_NAME
} from './constants.js';
import {extractJsonObject} from './evaluator.js';
import {parseEvidenceLocation} from './evidence.js';
import {resolveLastScanPaths} from './last-scan.js';
import {OpenCodeRuntime} from './runtime.js';
import {loadReviewSystemPrompt} from './system-prompts.js';
import type {
  ReviewComment,
  ReviewFinding,
  ReviewInlineComment,
  ReviewReport,
  ReviewSeverity,
  ScanCommandOptions,
  ScanReport
} from './types.js';

const REVIEW_PROMPT_TITLE = 'OpenShrike review synthesis';
const MAX_INLINE_COMMENTS_PER_FINDING = 5;
const REVIEW_SEVERITY_ORDER: Record<ReviewSeverity, number> = {
  error: 0,
  warning: 1,
  notice: 2
};

const rawModelCommentSchema = z.object({
  path: z.string().trim().min(1),
  line: z.number().int().min(1),
  body: z.string().trim().min(1).optional()
});

const rawModelFindingSchema = z.object({
  title: z.string().trim().min(1),
  severity: z.enum(['error', 'warning', 'notice']).optional(),
  summary: z.string().trim().min(1),
  check_ids: z.array(z.string().trim().min(1)).max(50).optional(),
  evidence: z.array(z.string().trim().min(1)).max(MAX_CHECK_EVIDENCE_ITEMS).optional(),
  remediation: z.array(z.string().trim().min(1)).max(MAX_CHECK_REMEDIATION_ITEMS).optional(),
  comments: z.array(rawModelCommentSchema).max(20).optional()
});

const rawModelReviewSchema = z.object({
  summary: z.string().trim().min(1).optional(),
  findings: z.array(rawModelFindingSchema).max(200).default([])
});

type RawModelFinding = z.infer<typeof rawModelFindingSchema>;
type ScanCheck = ScanReport['checks'][number];

export interface GenerateAndSaveReviewArtifactsOptions extends Pick<
  ScanCommandOptions,
  'configPath' | 'agent' | 'model' | 'fixAgent' | 'fixModel' | 'mockOpencode'
> {
  repoPath: string;
  report: ScanReport;
}

export async function generateAndSaveReviewArtifacts(
  options: GenerateAndSaveReviewArtifactsOptions
): Promise<{
  report: ReviewReport;
  markdown: string;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const reviewPaths = await resolveReviewPaths(options.repoPath);
  const review = options.report.summary.failed === 0
    ? buildFallbackReviewReport(options.report)
    : await resolveReviewReport(options, warnings);

  await fs.mkdir(path.dirname(reviewPaths.jsonPath), {recursive: true});

  try {
    await fs.writeFile(reviewPaths.jsonPath, `${JSON.stringify(review, null, 2)}\n`, 'utf8');
  } catch (error) {
    warnings.push(
      `Failed to write ${REVIEW_JSON_FILE_NAME}: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  try {
    await fs.writeFile(reviewPaths.markdownPath, `${review.body}\n`, 'utf8');
  } catch (error) {
    warnings.push(
      `Failed to write ${REVIEW_MARKDOWN_FILE_NAME}: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    report: review,
    markdown: review.body,
    warnings
  };
}

export async function resolveReviewPaths(repoPath: string): Promise<{
  jsonPath: string;
  markdownPath: string;
}> {
  const lastScanPaths = await resolveLastScanPaths(repoPath);
  const configDirectory = path.dirname(lastScanPaths.jsonPath);
  return {
    jsonPath: path.join(configDirectory, REVIEW_JSON_FILE_NAME),
    markdownPath: path.join(configDirectory, REVIEW_MARKDOWN_FILE_NAME)
  };
}

export async function loadSavedReviewMarkdown(repoPath: string): Promise<string | null> {
  const reviewPaths = await resolveReviewPaths(repoPath);
  try {
    return await fs.readFile(reviewPaths.markdownPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

export function buildReviewPrompt(lastScanMarkdown: string): string {
  return [
    'You are consolidating a saved OpenShrike scan snapshot into a pull-request review.',
    '',
    'Goals:',
    '- Merge duplicate or overlapping failures when they point to the same code evidence or root cause.',
    '- Ignore passing checks.',
    '- Filter out noisy, redundant, speculative, or non-actionable findings.',
    '- Keep only reviewer-facing findings that merit a PR comment or inline annotation.',
    '',
    'Return ONLY one JSON object with this schema:',
    '{',
    '  "summary": "short overall review summary",',
    '  "findings": [',
    '    {',
    '      "title": "short reviewer-facing title",',
    '      "severity": "error|warning|notice",',
    '      "summary": "1-3 sentences grounded only in the input scan report",',
    '      "check_ids": ["check-a", "check-b"],',
    '      "evidence": ["relative/path:line"],',
    '      "remediation": ["suggestion 1", "suggestion 2"],',
    '      "comments": [',
    '        {',
    '          "path": "relative/path.ts",',
    '          "line": 42,',
    '          "body": "inline review comment text for that exact line"',
    '        }',
    '      ]',
    '    }',
    '  ]',
    '}',
    '',
    'Rules:',
    '- Use only evidence that already exists in the input scan report.',
    '- Preserve useful remediation suggestions when the scan report already provides them.',
    '- Every `comments[].path` and `comments[].line` must map to an evidence location from the input report.',
    '- Prefer one consolidated finding over multiple near-duplicate findings when evidence overlaps.',
    '- Omit findings that do not merit a PR comment.',
    '- If there are no actionable findings, return `findings: []` and a brief `summary`.',
    '',
    'Saved last-scan markdown:',
    '---',
    lastScanMarkdown.trim(),
    '---'
  ].join('\n');
}

export function createReviewReportFromSynthesisPayload(
  payload: unknown,
  report: ScanReport
): ReviewReport {
  const parsed = rawModelReviewSchema.parse(payload);
  const normalizedFindings = parsed.findings.map((finding, index) =>
    normalizeModelFinding(finding, index)
  );
  const findings = mergeFindings(normalizedFindings);

  return buildReviewReport({
    repoPath: report.repo.path,
    failedCheckCount: report.summary.failed,
    overview: parsed.summary?.trim() || null,
    findings
  });
}

export function buildFallbackReviewReport(
  report: ScanReport,
  options: {
    overview?: string | undefined;
  } = {}
): ReviewReport {
  const failingChecks = report.checks.filter(check => check.status === 'fail');
  const groups = groupFailedChecksByEvidence(failingChecks);
  const findings = groups.map((group, index) => buildFallbackFinding(group, index));

  return buildReviewReport({
    repoPath: report.repo.path,
    failedCheckCount: report.summary.failed,
    overview: options.overview?.trim() || null,
    findings
  });
}

export function renderReviewMarkdown(review: ReviewReport): string {
  const lines = [
    '## OpenShrike Review',
    '',
    renderOverviewSentence(review)
  ];

  if (review.overview) {
    lines.push('', review.overview);
  }

  if (review.findings.length === 0) {
    return lines.join('\n').trimEnd();
  }

  lines.push('', 'Actionable findings:', '');

  review.findings.forEach((finding, index) => {
    const locationLabel = resolveFindingLocationLabel(finding);
    lines.push(
      `${index + 1}. **${finding.title}**${locationLabel ? ` (\`${locationLabel}\`)` : ''}`
    );
    lines.push(`   ${finding.summary}`);

    if (finding.check_ids.length > 0) {
      lines.push(`   Checks: ${finding.check_ids.map(checkId => `\`${checkId}\``).join(', ')}`);
    }

    if (finding.evidence.length > 0) {
      lines.push(`   Evidence: ${finding.evidence.map(evidence => `\`${evidence}\``).join(', ')}`);
    }

    if (finding.remediation.length > 0) {
      lines.push('   Remediations:');
      finding.remediation.forEach(remediation => {
        lines.push(`   - ${remediation}`);
      });
    }

    lines.push('');
  });

  return lines.join('\n').trimEnd();
}

async function synthesizeReviewWithFallback(
  options: GenerateAndSaveReviewArtifactsOptions,
  lastScanMarkdown: string,
  warnings: string[]
): Promise<ReviewReport> {
  try {
    return await synthesizeReviewWithOpenCode(options, lastScanMarkdown);
  } catch (error) {
    warnings.push(
      `Failed to synthesize review artifacts with OpenCode: ${error instanceof Error ? error.message : String(error)}. Wrote a fallback review instead.`
    );
    return buildFallbackReviewReport(options.report, {
      overview: 'OpenShrike generated this review directly from the raw scan report because review synthesis failed.'
    });
  }
}

async function resolveReviewReport(
  options: GenerateAndSaveReviewArtifactsOptions,
  warnings: string[]
): Promise<ReviewReport> {
  const lastScanPaths = await resolveLastScanPaths(options.repoPath);
  const lastScanMarkdown = await fs.readFile(lastScanPaths.markdownPath, 'utf8').catch(error => {
    warnings.push(
      `Failed to read ${LAST_SCAN_MARKDOWN_FILE_NAME} for review synthesis: ${error instanceof Error ? error.message : String(error)}. Wrote a fallback review instead.`
    );
    return null;
  });

  return options.mockOpencode || !lastScanMarkdown
    ? buildFallbackReviewReport(options.report, {
        ...(lastScanMarkdown === null
          ? {
              overview: 'OpenShrike generated this review from the raw scan report because the saved Markdown snapshot was unavailable.'
            }
          : {})
      })
    : await synthesizeReviewWithFallback(options, lastScanMarkdown, warnings);
}

async function synthesizeReviewWithOpenCode(
  options: GenerateAndSaveReviewArtifactsOptions,
  lastScanMarkdown: string
): Promise<ReviewReport> {
  const repoPath = path.resolve(options.report.repo.path);
  const agentName = options.agent?.trim() || DEFAULT_AGENT_NAME;
  const model = options.model?.trim() || DEFAULT_MODEL;
  const runtimeConfig = await loadRuntimeConfig(options.configPath, {
    agent: agentName,
    model,
    fixAgent: options.fixAgent,
    fixModel: options.fixModel
  });

  if (runtimeConfig.missingEnvVars.length > 0) {
    throw new Error(
      `Missing environment variables for review synthesis: ${runtimeConfig.missingEnvVars.join(', ')}`
    );
  }

  const runtime = await OpenCodeRuntime.create({
    repoPath,
    config: runtimeConfig.config
  });

  try {
    const responseText = await runtime.runPrompt({
      prompt: buildReviewPrompt(lastScanMarkdown),
      system: await loadReviewSystemPrompt(),
      agent: agentName,
      model,
      title: REVIEW_PROMPT_TITLE
    });
    return createReviewReportFromSynthesisPayload(
      JSON.parse(extractJsonObject(responseText.text)) as unknown,
      options.report
    );
  } finally {
    await runtime.close().catch(() => undefined);
  }
}

function normalizeModelFinding(rawFinding: RawModelFinding, index: number): ReviewFinding {
  const summary = rawFinding.summary.trim();
  const comments = normalizeModelComments(rawFinding.comments ?? [], summary);
  const evidence = dedupeStrings([
    ...(rawFinding.evidence ?? []).map(normalizeEvidenceReference),
    ...comments.map(comment => `${comment.path}:${comment.line}`)
  ]);

  return {
    id: `finding-${index + 1}`,
    title: rawFinding.title.trim(),
    severity: rawFinding.severity ?? 'warning',
    summary,
    check_ids: dedupeStrings(rawFinding.check_ids ?? []),
    evidence,
    remediation: dedupeStrings(rawFinding.remediation ?? []),
    comments: comments.length > 0
      ? comments
      : buildCommentsFromEvidence(evidence, summary)
  };
}

function normalizeModelComments(
  rawComments: ReadonlyArray<z.infer<typeof rawModelCommentSchema>>,
  fallbackBody: string
): ReviewComment[] {
  const deduped = new Map<string, ReviewComment>();

  for (const rawComment of rawComments) {
    const pathLabel = normalizeRelativePath(rawComment.path);
    const key = `${pathLabel}:${rawComment.line}`;
    const body = rawComment.body?.trim() || fallbackBody;
    const existing = deduped.get(key);

    if (!existing || body.length > existing.body.length) {
      deduped.set(key, {
        path: pathLabel,
        line: rawComment.line,
        body
      });
    }
  }

  return [...deduped.values()]
    .sort(compareComments)
    .slice(0, MAX_INLINE_COMMENTS_PER_FINDING);
}

function buildCommentsFromEvidence(
  evidence: readonly string[],
  body: string
): ReviewComment[] {
  return dedupeStrings(evidence)
    .map(item => parseEvidenceLocation(item))
    .filter((location): location is NonNullable<ReturnType<typeof parseEvidenceLocation>> => location !== null)
    .map(location => ({
      path: normalizeRelativePath(location.filePath),
      line: location.startLine,
      body
    }))
    .sort(compareComments)
    .slice(0, MAX_INLINE_COMMENTS_PER_FINDING);
}

function mergeFindings(findings: readonly ReviewFinding[]): ReviewFinding[] {
  const mergedByKey = new Map<string, ReviewFinding>();

  for (const finding of findings) {
    const key = buildFindingMergeKey(finding);
    const existing = mergedByKey.get(key);

    if (!existing) {
      mergedByKey.set(key, finding);
      continue;
    }

    mergedByKey.set(key, {
      ...existing,
      severity: selectHigherSeverity(existing.severity, finding.severity),
      title: selectLongerText(existing.title, finding.title),
      summary: selectLongerText(existing.summary, finding.summary),
      check_ids: dedupeStrings([...existing.check_ids, ...finding.check_ids]),
      evidence: dedupeStrings([...existing.evidence, ...finding.evidence]),
      remediation: dedupeStrings([...existing.remediation, ...finding.remediation]),
      comments: mergeComments(existing.comments, finding.comments)
    });
  }

  return [...mergedByKey.values()]
    .sort(compareFindings)
    .map((finding, index) => ({
      ...finding,
      id: `finding-${index + 1}`
    }));
}

function mergeComments(
  existingComments: readonly ReviewComment[],
  nextComments: readonly ReviewComment[]
): ReviewComment[] {
  const merged = new Map<string, ReviewComment>();

  [...existingComments, ...nextComments].forEach(comment => {
    const key = `${comment.path}:${comment.line}`;
    if (!merged.has(key)) {
      merged.set(key, comment);
    }
  });

  return [...merged.values()]
    .sort(compareComments)
    .slice(0, MAX_INLINE_COMMENTS_PER_FINDING);
}

function buildFindingMergeKey(finding: ReviewFinding): string {
  const commentKeys = finding.comments
    .map(comment => `${comment.path}:${comment.line}`)
    .sort();

  if (commentKeys.length > 0) {
    return `comment:${commentKeys.join('|')}`;
  }

  const evidenceKeys = finding.evidence
    .map(normalizeEvidenceReference)
    .sort();

  if (evidenceKeys.length > 0) {
    return `evidence:${evidenceKeys.join('|')}`;
  }

  return `check:${finding.check_ids.slice().sort().join('|')}|${finding.title.toLowerCase()}`;
}

function buildReviewReport(options: {
  repoPath: string;
  failedCheckCount: number;
  overview: string | null;
  findings: ReviewFinding[];
}): ReviewReport {
  const repoPath = path.resolve(options.repoPath);
  const comments: ReviewInlineComment[] = options.findings.flatMap(finding =>
    finding.comments.map(comment => ({
      ...comment,
      finding_id: finding.id,
      severity: finding.severity,
      remediation: [...finding.remediation]
    }))
  );

  const base: Omit<ReviewReport, 'body'> = {
    version: 1,
    generatedAt: new Date().toISOString(),
    repo: {
      path: repoPath
    },
    source: {
      last_scan_json: LAST_SCAN_JSON_FILE_NAME,
      last_scan_markdown: LAST_SCAN_MARKDOWN_FILE_NAME
    },
    overview: options.overview,
    summary: {
      source_failed_checks: options.failedCheckCount,
      total_findings: options.findings.length,
      total_comments: comments.length
    },
    findings: options.findings,
    comments
  };

  return {
    ...base,
    body: renderReviewMarkdown({
      ...base,
      body: ''
    })
  };
}

function groupFailedChecksByEvidence(
  checks: readonly ScanCheck[]
): ScanCheck[][] {
  const groups = new Map<string, ScanCheck[]>();

  for (const check of checks) {
    const signature = buildEvidenceSignature(check.evidence, check.id);
    const group = groups.get(signature);

    if (group) {
      group.push(check);
      continue;
    }

    groups.set(signature, [check]);
  }

  return [...groups.values()];
}

function buildFallbackFinding(
  checks: readonly ScanCheck[],
  index: number
): ReviewFinding {
  const evidence = dedupeStrings(
    checks.flatMap(check => check.evidence).map(normalizeEvidenceReference)
  );
  const summary = buildFallbackSummary(checks);
  const remediation = dedupeStrings(
    checks.flatMap(check => check.remediation.map(item => item.trim())).filter(Boolean)
  ).slice(0, MAX_CHECK_REMEDIATION_ITEMS);
  const comments = buildCommentsFromEvidence(
    evidence,
    buildFallbackCommentBody(checks, summary, remediation)
  );
  const firstEvidence = evidence[0];

  return {
    id: `finding-${index + 1}`,
    title: firstEvidence
      ? `Consolidated finding at ${firstEvidence}`
      : `Consolidated OpenShrike finding ${index + 1}`,
    severity: resolveFallbackSeverity(checks),
    summary,
    check_ids: checks.map(check => check.id),
    evidence,
    remediation,
    comments
  };
}

function buildFallbackSummary(checks: readonly ScanCheck[]): string {
  const firstCheck = checks[0];
  const rationales = dedupeStrings(
    checks
      .map(check => summarizeSentence(check.rationale))
      .filter(Boolean)
  );

  const lead = checks.length > 1
    ? `${checks.length} failing checks point to the same evidence.`
    : rationales[0] || firstCheck?.rationale.trim() || 'OpenShrike reported a failing finding at this location.';

  if (checks.length > 1 && rationales.length > 0) {
    return `${lead} ${rationales[0]}`;
  }

  return lead;
}

function buildFallbackCommentBody(
  checks: readonly ScanCheck[],
  summary: string,
  remediation: readonly string[]
): string {
  const lines = [
    `OpenShrike flagged this location from ${checks.map(check => `\`${check.id}\``).join(', ')}.`,
    '',
    summary
  ];

  if (remediation.length > 0) {
    lines.push('', `Suggested remediation: ${remediation.join(' ')}`);
  }

  return lines.join('\n').trim();
}

function resolveFallbackSeverity(
  checks: readonly ScanCheck[]
): ReviewSeverity {
  return checks.reduce<ReviewSeverity>((highest, check) => {
    return selectHigherSeverity(highest, mapConfidenceToSeverity(check.confidence));
  }, 'notice');
}

function buildEvidenceSignature(
  evidence: readonly string[],
  fallbackId: string
): string {
  const normalizedEvidence = dedupeStrings(evidence.map(normalizeEvidenceReference)).sort();
  return normalizedEvidence.length > 0
    ? normalizedEvidence.join('|')
    : `__no_evidence__:${fallbackId}`;
}

function renderOverviewSentence(review: ReviewReport): string {
  if (review.summary.source_failed_checks === 0) {
    return 'The saved scan report contains no failing checks, so there are no review comments to post.';
  }

  if (review.summary.total_findings === 0) {
    return `OpenShrike reviewed ${review.summary.source_failed_checks} failing ${pluralize('check', review.summary.source_failed_checks)}, but none remained actionable after consolidation.`;
  }

  return `OpenShrike consolidated ${review.summary.source_failed_checks} failing ${pluralize('check', review.summary.source_failed_checks)} into ${review.summary.total_findings} actionable ${pluralize('finding', review.summary.total_findings)}.`;
}

function resolveFindingLocationLabel(finding: ReviewFinding): string | null {
  const firstComment = finding.comments[0];
  if (firstComment) {
    return `${firstComment.path}:${firstComment.line}`;
  }

  return finding.evidence[0] ?? null;
}

function normalizeEvidenceReference(value: string): string {
  const trimmed = value.trim().replace(/^`|`$/gu, '');
  const location = parseEvidenceLocation(trimmed);
  if (!location) {
    return trimmed;
  }

  const normalizedPath = normalizeRelativePath(location.filePath);
  return location.startLine === location.endLine
    ? `${normalizedPath}:${location.startLine}`
    : `${normalizedPath}:${location.startLine}-${location.endLine}`;
}

function normalizeRelativePath(value: string): string {
  return value.trim().replace(/^\.\/+/u, '');
}

function compareFindings(left: ReviewFinding, right: ReviewFinding): number {
  const severityDelta = REVIEW_SEVERITY_ORDER[left.severity] - REVIEW_SEVERITY_ORDER[right.severity];
  if (severityDelta !== 0) {
    return severityDelta;
  }

  const locationDelta = compareNullableStrings(
    resolveFindingLocationLabel(left),
    resolveFindingLocationLabel(right)
  );
  if (locationDelta !== 0) {
    return locationDelta;
  }

  return left.title.localeCompare(right.title);
}

function compareComments(left: ReviewComment, right: ReviewComment): number {
  const pathDelta = left.path.localeCompare(right.path);
  if (pathDelta !== 0) {
    return pathDelta;
  }

  return left.line - right.line;
}

function compareNullableStrings(left: string | null, right: string | null): number {
  if (left === right) {
    return 0;
  }

  if (left === null) {
    return 1;
  }

  if (right === null) {
    return -1;
  }

  return left.localeCompare(right);
}

function dedupeStrings(values: readonly string[]): string[] {
  return [...new Set(values.map(value => value.trim()).filter(Boolean))];
}

function summarizeSentence(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  return trimmed.split(/(?<=[.!?])\s+/u)[0]?.trim() || trimmed;
}

function selectHigherSeverity(left: ReviewSeverity, right: ReviewSeverity): ReviewSeverity {
  return REVIEW_SEVERITY_ORDER[left] <= REVIEW_SEVERITY_ORDER[right] ? left : right;
}

function selectLongerText(left: string, right: string): string {
  return right.length > left.length ? right : left;
}

function mapConfidenceToSeverity(confidence: ScanReport['checks'][number]['confidence']): ReviewSeverity {
  switch (confidence) {
    case 'HIGH':
      return 'error';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'notice';
  }
}

function pluralize(noun: string, count: number): string {
  return count === 1 ? noun : `${noun}s`;
}
