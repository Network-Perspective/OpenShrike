import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {createScanLogger} from '../src/lib/scan-log.js';

const tempRoots: string[] = [];

describe('createScanLogger', () => {
  afterEach(async () => {
    await Promise.all(tempRoots.splice(0).map(root => fs.rm(root, {recursive: true, force: true})));
  });

  it('writes jsonl entries to the requested file', async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'openshrike-log-'));
    tempRoots.push(tempRoot);

    const logPath = path.join(tempRoot, 'runtime', 'scan.jsonl');
    const logger = await createScanLogger(logPath);
    expect(logger).not.toBeNull();

    logger!.write('example', {
      nested: {
        ok: true
      }
    });
    await logger!.close();

    const lines = (await fs.readFile(logPath, 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(2);

    expect(lines[0]).toBeDefined();
    expect(lines[1]).toBeDefined();

    const opened = parseJson(lines[0]!, isKindEntry);
    const entry = parseJson(lines[1]!, isNestedEntry);

    expect(opened.kind).toBe('log.opened');
    expect(entry.kind).toBe('example');
    expect(entry.data.nested.ok).toBe(true);
  });
});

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

function isKindEntry(value: unknown): value is {kind: string} {
  return isRecord(value) && typeof value.kind === 'string';
}

function isNestedEntry(value: unknown): value is {kind: string; data: {nested: {ok: boolean}}} {
  return isRecord(value)
    && typeof value.kind === 'string'
    && isRecord(value.data)
    && isRecord(value.data.nested)
    && typeof value.data.nested.ok === 'boolean';
}
