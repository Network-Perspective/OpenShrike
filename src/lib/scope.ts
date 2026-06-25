import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {
  DEFAULT_PULL_REQUEST_BASE_BRANCH_NAMES,
  MAX_SCOPE_EVIDENCE_OUTPUT_LINES,
  SCOPE_VALUES
} from './constants.js';
import {runProcess} from './process.js';
import type {
  ScanScopeContext,
  ScanScopeFileCoverage,
  ScanScopeKind
} from './types.js';

interface PromptCommandCapture {
  description: string;
  command: string;
  output: string;
}

export function parseScanScopeKind(value: string): ScanScopeKind | null {
  const normalized = value.trim().toLowerCase();
  return (SCOPE_VALUES as readonly string[]).includes(normalized)
    ? (normalized as ScanScopeKind)
    : null;
}

export async function discoverDefaultPullRequestTarget(repoPath: string): Promise<string | null> {
  return await discoverDefaultPullRequestTargetWithLookup(repoPath, async candidate => {
    return await gitReferenceExists(repoPath, candidate);
  });
}

export function discoverDefaultPullRequestTargetSync(repoPath: string): string | null {
  return discoverDefaultPullRequestTargetWithLookupSync(repoPath, candidate => {
    return gitReferenceExistsSync(repoPath, candidate);
  });
}

export async function resolveScanScope(
  repoPath: string,
  kind: ScanScopeKind,
  target?: string
): Promise<ScanScopeContext> {
  await ensureGitRepository(repoPath);

  switch (kind) {
    case 'uncommitted':
      return await resolveUncommitted(repoPath);
    case 'commit':
      return await resolveCommit(repoPath, target);
    case 'branch':
      return await resolveBranch(repoPath, target);
    case 'pr':
      return await resolvePullRequest(repoPath, target);
    case 'full':
      return {
        kind,
        label: 'full repository',
        files: [],
        isFullRepository: true
      };
  }
}

async function resolveUncommitted(repoPath: string): Promise<ScanScopeContext> {
  const [trackedFiles, trackedDiffCapture, untrackedFiles] = await Promise.all([
    resolveFilesFromDiff(repoPath, 'HEAD'),
    captureGitCommand(
      repoPath,
      'Tracked changes relative to HEAD',
      buildDiffArgs('HEAD')
    ),
    resolveUntrackedFiles(repoPath)
  ]);
  const untrackedCaptures = await Promise.all(
    untrackedFiles.map(async filePath => {
      return await captureGitCommand(
        repoPath,
        `Untracked file patch: ${filePath}`,
        buildUntrackedDiffArgs(filePath),
        {allowedExitCodes: [0, 1]}
      );
    })
  );
  const files = [...trackedFiles, ...untrackedFiles].filter(uniqueIgnoreCase);

  return {
    kind: 'uncommitted',
    label: 'uncommitted changes',
    files,
    isFullRepository: false,
    fileCoverage: buildFileCoverage(files, [trackedDiffCapture, ...untrackedCaptures]),
    scopeEvidence: finalizeScopeEvidence([trackedDiffCapture, ...untrackedCaptures])
  };
}

async function resolveCommit(repoPath: string, target?: string): Promise<ScanScopeContext> {
  if (!target) {
    throw new Error("Scope 'commit' requires '--target <COMMIT_OR_RANGE>'.");
  }

  const diffSpec = target.includes('..') ? target : `${target}^!`;
  const files = await resolveFilesFromDiff(repoPath, diffSpec);
  const diffCapture = await captureGitCommand(
    repoPath,
    `Commit diff for ${target}`,
    buildDiffArgs(diffSpec)
  );

  return {
    kind: 'commit',
    label: `commit ${target}`,
    files,
    isFullRepository: false,
    fileCoverage: buildFileCoverage(files, [diffCapture]),
    scopeEvidence: finalizeScopeEvidence([diffCapture])
  };
}

async function resolveBranch(repoPath: string, target?: string): Promise<ScanScopeContext> {
  const resolvedTarget = target?.trim() || await discoverDefaultPullRequestTarget(repoPath);
  if (!resolvedTarget) {
    throw new Error("Scope 'branch' requires '--target <BASE_BRANCH>' because no default branch target could be discovered.");
  }

  const diffSpec = resolvedTarget.includes('..') ? resolvedTarget : `${resolvedTarget}...HEAD`;
  const files = await resolveFilesFromDiff(repoPath, diffSpec);
  const diffCapture = await captureGitCommand(
    repoPath,
    `Branch diff for ${diffSpec}`,
    buildDiffArgs(diffSpec)
  );

  return {
    kind: 'branch',
    label: `branch diff ${diffSpec}`,
    files,
    isFullRepository: false,
    fileCoverage: buildFileCoverage(files, [diffCapture]),
    scopeEvidence: finalizeScopeEvidence([diffCapture])
  };
}

async function resolvePullRequest(repoPath: string, target?: string): Promise<ScanScopeContext> {
  const diffSpec = target?.trim() || await discoverDefaultPullRequestTarget(repoPath);
  if (!diffSpec) {
    throw new Error("Scope 'pr' requires '--target <DIFF_SPEC>' because no default base branch could be discovered.");
  }

  const files = await resolveFilesFromDiff(repoPath, diffSpec);
  const diffCapture = await captureGitCommand(
    repoPath,
    `Pull request diff for ${diffSpec}`,
    buildDiffArgs(diffSpec)
  );

  return {
    kind: 'pr',
    label: `pull request diff ${diffSpec}`,
    files,
    isFullRepository: false,
    fileCoverage: buildFileCoverage(files, [diffCapture]),
    scopeEvidence: finalizeScopeEvidence([diffCapture])
  };
}

async function resolveFilesFromDiff(repoPath: string, diffSpec: string): Promise<string[]> {
  const {stdout} = await runGit(repoPath, ['diff', '--name-only', diffSpec]);
  return parseNameOnlyOutput(stdout);
}

async function resolveUntrackedFiles(repoPath: string): Promise<string[]> {
  const {stdout} = await runGit(repoPath, ['--no-pager', 'ls-files', '--others', '--exclude-standard']);
  return parseNameOnlyOutput(stdout);
}

function parseNameOnlyOutput(output: string): string[] {
  return output
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(normalizeRelativePath)
    .filter(uniqueIgnoreCase);
}

function normalizeRelativePath(value: string): string {
  return value.replaceAll('\\', '/');
}

function uniqueIgnoreCase(value: string, index: number, values: string[]): boolean {
  return values.findIndex(item => item.toLowerCase() === value.toLowerCase()) === index;
}

async function ensureGitRepository(repoPath: string): Promise<void> {
  try {
    await runGit(repoPath, ['rev-parse', '--is-inside-work-tree']);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isGitOwnershipProtectionError(message)) {
      throw new Error(
        [
          `Repository path is blocked by Git safe.directory ownership protection: ${path.resolve(repoPath)}`,
          'This usually means the repository owner does not match the current process user inside the selected runtime.'
        ].join('\n'),
        {cause: error}
      );
    }

    throw new Error(`Repository path is not a valid git repository: ${path.resolve(repoPath)}`, {
      cause: error
    });
  }
}

function isGitOwnershipProtectionError(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes('detected dubious ownership')
    || normalized.includes('safe.directory');
}

function buildDefaultPullRequestBaseRefCandidates(): string[] {
  return DEFAULT_PULL_REQUEST_BASE_BRANCH_NAMES.flatMap(branchName => [
    `origin/${branchName}`,
    branchName
  ]);
}

async function discoverDefaultPullRequestTargetWithLookup(
  repoPath: string,
  lookup: (candidate: string) => Promise<boolean>
): Promise<string | null> {
  try {
    await runGit(repoPath, ['rev-parse', '--is-inside-work-tree']);
  } catch {
    return null;
  }

  for (const candidate of buildDefaultPullRequestBaseRefCandidates()) {
    if (await lookup(candidate)) {
      return `${candidate}...HEAD`;
    }
  }

  return null;
}

function discoverDefaultPullRequestTargetWithLookupSync(
  repoPath: string,
  lookup: (candidate: string) => boolean
): string | null {
  try {
    execGitSync(repoPath, ['rev-parse', '--is-inside-work-tree']);
  } catch {
    return null;
  }

  for (const candidate of buildDefaultPullRequestBaseRefCandidates()) {
    if (lookup(candidate)) {
      return `${candidate}...HEAD`;
    }
  }

  return null;
}

async function gitReferenceExists(repoPath: string, reference: string): Promise<boolean> {
  try {
    await runGit(repoPath, ['rev-parse', '--verify', '--quiet', reference]);
    return true;
  } catch {
    return false;
  }
}

function gitReferenceExistsSync(repoPath: string, reference: string): boolean {
  try {
    execGitSync(repoPath, ['rev-parse', '--verify', '--quiet', reference]);
    return true;
  } catch {
    return false;
  }
}

function execGitSync(repoPath: string, args: string[]): string {
  try {
    return execFileSync('git', ['-C', repoPath, ...args], {
      encoding: 'utf8',
      stdio: 'pipe'
    });
  } catch (error) {
    if (isZeroExitExecFileError(error)) {
      return error.stdout;
    }

    throw error;
  }
}

function isZeroExitExecFileError(error: unknown): error is {
  status: 0;
  stdout: string;
} {
  return typeof error === 'object'
    && error !== null
    && 'status' in error
    && 'stdout' in error
    && (error as {status?: unknown}).status === 0
    && typeof (error as {stdout?: unknown}).stdout === 'string';
}

function buildDiffArgs(diffSpec: string): string[] {
  return [
    '--no-pager',
    'diff',
    '--no-color',
    '--no-ext-diff',
    '--find-renames',
    '--submodule=short',
    '--relative',
    diffSpec
  ];
}

function buildUntrackedDiffArgs(filePath: string): string[] {
  return ['--no-pager', 'diff', '--no-color', '--no-index', '--', '/dev/null', filePath];
}

function buildFileCoverage(
  files: readonly string[],
  captures: readonly PromptCommandCapture[]
): ScanScopeContext['fileCoverage'] {
  if (files.length === 0) {
    return undefined;
  }

  const coverageByPath = new Map<string, ScanScopeFileCoverage>();

  for (const capture of captures) {
    const parsedCoverage = parseDiffFileCoverage(capture.output);
    for (const coverage of parsedCoverage) {
      const normalizedPath = normalizeRelativePath(coverage.filePath);
      const existing = coverageByPath.get(normalizedPath);
      if (existing) {
        existing.wholeFile = existing.wholeFile || coverage.wholeFile;
        existing.lineRanges = mergeLineRanges([...existing.lineRanges, ...coverage.lineRanges]);
        continue;
      }

      coverageByPath.set(normalizedPath, {
        filePath: normalizedPath,
        wholeFile: coverage.wholeFile,
        lineRanges: mergeLineRanges(coverage.lineRanges)
      });
    }
  }

  const orderedCoverage = files
    .map(filePath => coverageByPath.get(normalizeRelativePath(filePath)))
    .filter((coverage): coverage is ScanScopeFileCoverage => Boolean(coverage))
    .map(coverage => ({
      filePath: coverage.filePath,
      wholeFile: coverage.wholeFile,
      lineRanges: coverage.lineRanges.map(range => ({...range}))
    }));

  return orderedCoverage.length > 0
    ? orderedCoverage
    : undefined;
}

function parseDiffFileCoverage(output: string): ScanScopeFileCoverage[] {
  const coverageByPath = new Map<string, ScanScopeFileCoverage>();
  const lines = output.split('\n');
  let current: {
    filePath: string | null;
    oldPath: string | null;
    newPath: string | null;
    wholeFile: boolean;
    lineRanges: Array<{startLine: number; endLine: number}>;
  } | null = null;

  const flushCurrent = (): void => {
    if (!current) {
      return;
    }

    const filePath = current.filePath ?? current.newPath ?? current.oldPath;
    if (!filePath) {
      current = null;
      return;
    }

    const normalizedPath = normalizeRelativePath(filePath);
    const nextRanges = mergeLineRanges(current.lineRanges);
    const existing = coverageByPath.get(normalizedPath);
    if (existing) {
      existing.wholeFile = existing.wholeFile || current.wholeFile;
      existing.lineRanges = mergeLineRanges([...existing.lineRanges, ...nextRanges]);
    } else {
      coverageByPath.set(normalizedPath, {
        filePath: normalizedPath,
        wholeFile: current.wholeFile,
        lineRanges: nextRanges
      });
    }

    current = null;
  };

  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      flushCurrent();
      current = {
        filePath: null,
        oldPath: null,
        newPath: null,
        wholeFile: false,
        lineRanges: []
      };
      continue;
    }

    if (!current) {
      continue;
    }

    if (line.startsWith('new file mode ')) {
      current.wholeFile = true;
      continue;
    }

    if (line.startsWith('--- ')) {
      current.oldPath = parseDiffPath(line.slice(4));
      if (!current.filePath && current.oldPath) {
        current.filePath = current.oldPath;
      }
      continue;
    }

    if (line.startsWith('+++ ')) {
      current.newPath = parseDiffPath(line.slice(4));
      if (current.newPath) {
        current.filePath = current.newPath;
      } else if (current.oldPath) {
        current.filePath = current.oldPath;
      }
      if (!current.oldPath && current.newPath) {
        current.wholeFile = true;
      }
      continue;
    }

    if (line.startsWith('@@ ')) {
      const range = parseHunkLineRange(line);
      if (range) {
        current.lineRanges.push(range);
      }
    }
  }

  flushCurrent();

  return [...coverageByPath.values()];
}

function parseDiffPath(value: string): string | null {
  let normalized = value.trim();
  if (
    (normalized.startsWith('"') && normalized.endsWith('"'))
    || (normalized.startsWith('\'') && normalized.endsWith('\''))
  ) {
    normalized = normalized.slice(1, -1);
  }

  if (normalized === '/dev/null' || normalized.length === 0) {
    return null;
  }

  if (normalized.startsWith('a/') || normalized.startsWith('b/')) {
    normalized = normalized.slice(2);
  }

  return normalizeRelativePath(normalized);
}

function parseHunkLineRange(line: string): {startLine: number; endLine: number} | null {
  const match = /^@@ -\d+(?:,\d+)? \+(?<start>\d+)(?:,(?<count>\d+))? @@/u.exec(line);
  if (!match?.groups?.start) {
    return null;
  }

  const startLine = Number.parseInt(match.groups.start, 10);
  const lineCount = Number.parseInt(match.groups.count ?? '1', 10);
  if (!Number.isFinite(startLine) || !Number.isFinite(lineCount)) {
    return null;
  }

  if (lineCount > 0) {
    const normalizedStart = Math.max(1, startLine);
    return {
      startLine: normalizedStart,
      endLine: normalizedStart + lineCount - 1
    };
  }

  const anchorLine = startLine > 0 ? startLine : 1;
  return {
    startLine: anchorLine,
    endLine: anchorLine
  };
}

function mergeLineRanges(
  ranges: ReadonlyArray<{startLine: number; endLine: number}>
): Array<{startLine: number; endLine: number}> {
  if (ranges.length === 0) {
    return [];
  }

  const sorted = ranges
    .map(range => ({
      startLine: Math.max(1, Math.min(range.startLine, range.endLine)),
      endLine: Math.max(1, Math.max(range.startLine, range.endLine))
    }))
    .sort((left, right) => left.startLine - right.startLine || left.endLine - right.endLine);

  const merged = [sorted[0]!];
  for (const range of sorted.slice(1)) {
    const previous = merged[merged.length - 1]!;
    if (range.startLine <= previous.endLine + 1) {
      previous.endLine = Math.max(previous.endLine, range.endLine);
      continue;
    }

    merged.push({...range});
  }

  return merged;
}

function finalizeScopeEvidence(captures: PromptCommandCapture[]): ScanScopeContext['scopeEvidence'] {
  const nonEmptyCaptures = captures.filter(capture => capture.output.trim().length > 0);
  if (totalOutputLines(nonEmptyCaptures) <= MAX_SCOPE_EVIDENCE_OUTPUT_LINES) {
    return {
      mode: 'complete',
      commands: nonEmptyCaptures
    };
  }

  return {
    mode: 'omitted',
    commands: nonEmptyCaptures.map(capture => ({
      description: capture.description,
      command: capture.command,
      output: ''
    }))
  };
}

function totalOutputLines(captures: PromptCommandCapture[]): number {
  return captures.reduce((sum, capture) => sum + countOutputLines(capture.output), 0);
}

function countOutputLines(output: string): number {
  const normalized = output.trimEnd();
  if (normalized.length === 0) {
    return 0;
  }

  return normalized.split('\n').length;
}

async function captureGitCommand(
  repoPath: string,
  description: string,
  args: string[],
  options: {
    allowedExitCodes?: number[];
  } = {}
): Promise<PromptCommandCapture> {
  const commandArgs = ['-C', repoPath, ...args];
  const {stdout} = await runProcess('git', commandArgs, {
    cwd: repoPath,
    ...(options.allowedExitCodes ? {allowedExitCodes: options.allowedExitCodes} : {})
  });

  return {
    description,
    command: formatShellCommand('git', commandArgs),
    output: stdout.trimEnd()
  };
}

function formatShellCommand(command: string, args: string[]): string {
  return [command, ...args].map(quoteShellArg).join(' ');
}

function quoteShellArg(value: string): string {
  return /^[A-Za-z0-9_./:=+-]+$/.test(value)
    ? value
    : `'${value.replaceAll("'", "'\\''")}'`;
}

async function runGit(
  repoPath: string,
  args: string[],
  options: {
    allowedExitCodes?: number[];
  } = {}
) {
  return await runProcess('git', ['-C', repoPath, ...args], {
    cwd: repoPath,
    ...(options.allowedExitCodes ? {allowedExitCodes: options.allowedExitCodes} : {})
  });
}
