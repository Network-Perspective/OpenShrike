import fs from 'node:fs/promises';
import path from 'node:path';
import {resolveFromToolRoot} from '../../src/lib/project-root.js';
import type {ScanReport} from '../../src/lib/types.js';
import {describe, expect, it} from 'vitest';
import {TERMINAL_OUTPUT_TIMEOUT_MS, TERMINAL_TEST_TIMEOUT_MS, TerminalSession} from './support/terminal-session.js';
import {
  createPhase3FixFixture,
  removeTempPaths,
  type Phase3FixFixture
} from './support/test-env.js';

describe('fix terminal e2e', () => {
  it('fixes a failing saved report, rechecks it, and captures both outbound prompts', async () => {
    let fixture: Phase3FixFixture | null = null;
    let session: TerminalSession | null = null;

    try {
      fixture = await createPhase3FixFixture();

      session = TerminalSession.spawn({
        command: fixture.commandPath,
        args: ['fix', '--last-scan', '--output', 'json'],
        cwd: fixture.repoRoot,
        env: fixture.env,
        cols: 120,
        rows: 40
      });

      await session.waitForText('"bundle_id"', {
        source: 'raw',
        timeoutMs: TERMINAL_OUTPUT_TIMEOUT_MS
      });

      const exit = await session.waitForExit(30_000);
      expect(exit.exitCode).toBe(0);

      const report = extractJsonValue(session.rawOutput(), isScanReport);
      expect(report.bundle_id).toBe('project-checks');
      expect(report.summary.total_checks).toBe(1);
      expect(report.summary.passed).toBe(1);
      expect(report.summary.failed).toBe(0);
      expect(report.summary.unknown).toBe(0);
      expect(report.checks).toHaveLength(1);
      expect(report.checks[0]).toMatchObject({
        id: fixture.checkId,
        status: 'pass',
        confidence: 'HIGH',
        evidence: [`${fixture.changedFilePath}:1`],
        rationale: 'The auth token is trimmed before checking length.'
      });

      await expect(fs.readFile(path.join(fixture.repoRoot, fixture.changedFilePath), 'utf8'))
        .resolves.toBe(fixture.fixedSource);

      const savedReport = extractJsonValue(
        await fs.readFile(path.join(fixture.repoRoot, '.openshrike', 'last-scan.json'), 'utf8'),
        hasReport
      );
      expect(savedReport.report.summary.passed).toBe(1);
      expect(savedReport.report.summary.failed).toBe(0);
      expect(savedReport.report.checks[0]?.status).toBe('pass');

      const promptLog = await readJsonLines(fixture.fakeOpencodeLogPath);
      const promptEntries = promptLog.filter(
        (entry): entry is {
          type: 'session.prompt';
          title: string;
          promptText: string;
          model: {providerID: string; modelID: string};
          body: {system?: string};
        } => entry.type === 'session.prompt'
      );
      expect(promptEntries).toHaveLength(2);

      const [fixPrompt, recheckPrompt] = promptEntries;
      const expectedFixSystemPrompt = (
        await fs.readFile(resolveFromToolRoot('prompts', 'fix-system.md'), 'utf8')
      ).trim();
      const expectedScanSystemPrompt = (
        await fs.readFile(resolveFromToolRoot('prompts', 'scan-system.md'), 'utf8')
      ).trim();
      expect(fixPrompt?.title).toBe(`${fixture.checkId} fix`);
      expect(fixPrompt?.model).toEqual({
        providerID: 'openai',
        modelID: 'gpt-4o-mini'
      });
      expect(fixPrompt?.body.system).toBe(expectedFixSystemPrompt);
      expect(fixPrompt?.promptText).toContain('You are fixing one OpenShrike finding in repository path:');
      expect(fixPrompt?.promptText).toContain(`Check id: ${fixture.checkId}`);
      expect(fixPrompt?.promptText).toContain(fixture.checkDefinition);
      expect(fixPrompt?.promptText).toContain('Latest failed result:');
      expect(fixPrompt?.promptText).toContain('"status": "fail"');
      expect(fixPrompt?.promptText).toContain('Trim the token before testing its length.');
      expect(fixPrompt?.promptText).toContain('Make the smallest repository change needed to satisfy this one check.');

      expect(recheckPrompt?.title).toBe(fixture.checkId);
      expect(recheckPrompt?.model).toEqual({
        providerID: 'openai',
        modelID: 'gpt-4o-mini'
      });
      expect(recheckPrompt?.body.system).toBe(expectedScanSystemPrompt);
      expect(recheckPrompt?.promptText).toContain(`Check id: ${fixture.checkId}`);
      expect(recheckPrompt?.promptText).toContain(fixture.checkDefinition);
      expect(recheckPrompt?.promptText).toContain('Recheck baseline:');
      expect(recheckPrompt?.promptText).toContain('Trim the token before testing its length.');
      expect(recheckPrompt?.promptText).toContain('Scoped file allowlist (1):');
      expect(recheckPrompt?.promptText).toContain(`- ${fixture.changedFilePath}`);
    } finally {
      await session?.close();
      if (fixture) {
        await removeTempPaths(fixture.tempPaths);
      }
    }
  }, TERMINAL_TEST_TIMEOUT_MS);
});

async function readJsonLines(filePath: string): Promise<Array<Record<string, unknown>>> {
  const raw = await fs.readFile(filePath, 'utf8');
  return raw
    .split(/\r?\n/u)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => parseJson(line, isRecord));
}

function extractJsonValue<T>(rawOutput: string, isValue: (value: unknown) => value is T): T {
  const start = rawOutput.indexOf('{');
  const end = rawOutput.lastIndexOf('}');

  if (start < 0 || end < start) {
    throw new Error(`Could not locate a JSON value in terminal output:\n${rawOutput}`);
  }

  return parseJson(rawOutput.slice(start, end + 1), isValue);
}

function parseJson<T>(raw: string, isValue: (value: unknown) => value is T): T {
  const parsed: unknown = JSON.parse(raw);
  if (!isValue(parsed)) {
    throw new Error('Parsed JSON had an unexpected shape.');
  }

  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isScanReport(value: unknown): value is ScanReport {
  if (!isRecord(value)) {
    return false;
  }

  const summary = value.summary;
  return typeof value.bundle_id === 'string'
    && typeof value.policy_version === 'string'
    && isRecord(value.repo)
    && typeof value.repo.path === 'string'
    && isRecord(summary)
    && typeof summary.total_checks === 'number'
    && typeof summary.passed === 'number'
    && typeof summary.failed === 'number'
    && typeof summary.unknown === 'number'
    && Array.isArray(value.checks);
}

function hasReport(value: unknown): value is {report: ScanReport} {
  return isRecord(value) && isScanReport(value.report);
}
