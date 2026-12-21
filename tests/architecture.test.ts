import {projectFiles} from 'archunit';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';

// Use RegExp paths because minimatch 11 removed the glob compiler used by ArchUnit.
describe('source architecture', () => {
  it('has no import cycles', async () => {
    const rule = projectFiles().inPath(/^src\//).should().haveNoCycles();
    expect(await rule.check()).toEqual([]);
  });

  // CLI → commands → terminal UI → lib; VS Code → lib independently.
  it.each([
    ['shared library', /^src\/lib\//, /^src\/(?:cli\.ts$|(?:commands|ui|vscode)\/)/],
    ['terminal UI', /^src\/ui\//, /^src\/(?:cli\.ts$|(?:commands|vscode)\/)/],
    ['commands', /^src\/commands\//, /^src\/(?:cli\.ts$|vscode\/)/],
    ['headless workers', /^src\/commands\/[^/]*-worker\.ts$/, /^src\/ui\//],
    ['CLI entry point', /^src\/cli\.ts$/, /^src\/(?:ui|vscode)\//],
    ['VS Code extension', /^src\/vscode\//, /^src\/(?:cli\.ts$|(?:commands|ui)\/)/],
    ['VS Code views', /^src\/vscode\/views\//, /^src\/vscode\/(?:commands|scan-controller)\.ts$/],
    ['production code', /^src\//, /^tests\//]
  ])('%s: forbid %s → %s', async (_layer, source, forbidden) => {
    const rule = projectFiles().inPath(source).shouldNot().dependOnFiles().inPath(forbidden);
    expect(await rule.check()).toEqual([]);
  });

  // ArchUnit excludes node_modules from its dependency graph.
  it.each([
    ['VS Code API', /^vscode$/, /^src\/vscode\//],
    ['terminal rendering', /^(ink|ink-scroll-view|react)(\/|$)/, /^src\/ui\//],
    ['argument parsing', /^commander$/, /^src\/(?:cli\.ts$|commands\/)/]
  ] as const)('keeps %s in its adapter', async (name, packages, adapter) => {
    const rule = projectFiles().inPath(/^src\//, {except: adapter}).shouldNot().adhereTo(
      file => ts.preProcessFile(file.content).importedFiles.some(dep => packages.test(dep.fileName)),
      `${name} belongs in ${adapter}`
    );
    expect(await rule.check()).toEqual([]);
  });
});
