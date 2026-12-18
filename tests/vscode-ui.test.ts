import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';
import {createEmptyScanState, createSampleScanState, getDefaultSelectedFindingId, sortFindings} from '../src/vscode/scan-data.js';
import {OpenShrikeExtensionModel} from '../src/vscode/extension-model.js';
import {
  createCheckingInitEnvironmentState,
  createErrorInitEnvironmentState,
  createMissingInitEnvironmentState,
  createMissingShrikeInitEnvironmentState,
  createReadyInitEnvironmentState,
  createUnsupportedInitEnvironmentState
} from '../src/vscode/init-environment-state.js';
import {buildScanViewModel} from '../src/vscode/scan-view-model.js';
import {createScanStateFromResults} from '../src/vscode/scan-state.js';
import {renderChecksHtml} from '../src/vscode/views/checks-html.js';
import {OpenShrikeChecksViewProvider} from '../src/vscode/views/checks-view.js';
import {renderFindingDetailHtml} from '../src/vscode/views/detail-html.js';
import {renderSummaryHtml} from '../src/vscode/views/summary-html.js';
import {OpenShrikeSummaryViewProvider} from '../src/vscode/views/summary-view.js';

vi.mock('vscode', () => ({}));

describe('VS Code sample scan state', () => {
  it('builds summary counts from the staged design snapshot', () => {
    const state = createSampleScanState({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace'
    });

    expect(state.counts.fail).toBe(2);
    expect(state.counts.unknown).toBe(3);
    expect(state.counts.pass).toBe(19);
    expect(state.counts.total).toBe(24);
    expect(state.counts.visible).toBe(10);
  });

  it('selects the staged security finding by default', () => {
    const state = createSampleScanState();

    expect(getDefaultSelectedFindingId(state)).toBe('BP-SEC-001');
  });

  it('sorts findings by status using fail, inconclusive, then pass', () => {
    const state = createSampleScanState();
    const sorted = sortFindings(state.findings, 'status');

    expect(sorted.slice(0, 2).map(finding => finding.id)).toEqual(['BP-SEC-001', 'TS-ARCH-001']);
    expect(sorted.at(-1)?.status).toBe('pass');
  });

  it('sorts findings by check id', () => {
    const state = createSampleScanState();
    const sorted = sortFindings(state.findings, 'id');

    expect(sorted[0]?.id).toBe('BP-API-002');
  });

  it('sorts findings alphabetically by check name', () => {
    const state = createSampleScanState();
    const sorted = sortFindings(state.findings, 'name');

    expect(sorted[0]?.title).toBe('Architectural decisions are recorded');
  });
});

describe('VS Code summary HTML', () => {
  it('renders the custom summary panel from the staged design snapshot', () => {
    const viewModel = buildScanViewModel({
      state: createSampleScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace'
      }),
      selectedFindingId: 'BP-SEC-001',
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('24 total checks scanned');
    expect(html).toContain('Target');
    expect(html).toContain('Tokens In / Out');
    expect(html).toContain('430K / 27K');
    expect(html).toContain('Duration');
    expect(html).toContain('origin/main...HEAD');
    expect(html).toContain('Scope: uncommitted changes');
    expect(html).toContain('Runtime');
    expect(html).toContain('Parallelism');
    expect(html).not.toContain('>Run Scan<');
    expect(html).not.toContain('>Load Last Scan<');
    expect(html).not.toContain('>Show Output<');
  });

  it('does not render a summary cancel button even while a scan is active', () => {
    const viewModel = buildScanViewModel({
      state: {
        ...createSampleScanState({
          workspaceName: 'Workspace',
          workspacePath: '/tmp/workspace'
        }),
        canCancel: true
      },
      selectedFindingId: 'BP-SEC-001',
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).not.toContain('data-action="cancel-scan"');
    expect(html).not.toContain("vscode.postMessage({type: 'cancel-scan'})");
    expect(html).not.toContain('Cancel</button>');
  });

  it('renders a clickable scope control when the summary is idle', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace'
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('command:openshrike.runScanWithScopeOverride');
    expect(html).toContain('Scope: uncommitted changes');
  });

  it('renders an initialization prompt instead of scan metrics for uninitialized repositories', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        activeOperationLabel: 'Run `shrike init` in the integrated terminal to initialize this repository.',
        isInitialized: false,
        initEnvironment: createReadyInitEnvironmentState({
          detectedNodeVersion: 'v22.18.0',
          detectedNodePath: '/usr/bin/node',
          detectedShrikePath: '/usr/bin/shrike'
        })
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('Repository initialization required');
    expect(html).toContain('OpenShrike will run <code>shrike init</code> in the integrated terminal');
    expect(html).toContain('Node.js v22.18.0 and shrike CLI detected');
    expect(html).toContain('command:openshrike.runInitInTerminal');
    expect(html).toContain('Run shrike init');
    expect(html).toContain('command:openshrike.refreshInitialization');
    expect(html).toContain('>Done<');
    expect(html).toContain('setup-action is-success');
    expect(html).not.toContain('command:openshrike.openNodeInstallPage');
    expect(html).not.toContain('command:openshrike.installShrikeCli');
    expect(html).not.toContain('command:openshrike.runScanWithScopeOverride');
    expect(html).not.toContain('Last scan snapshot:');
  });

  it('renders a transient checking state before Node.js readiness is known', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        isInitialized: false,
        initEnvironment: createCheckingInitEnvironmentState()
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('Checking Node.js and shrike CLI on the workspace host...');
    expect(html).not.toContain('command:openshrike.runInitInTerminal');
    expect(html).not.toContain('command:openshrike.openNodeInstallPage');
    expect(html).toContain('command:openshrike.refreshInitialization');
  });

  it('renders an install path when Node.js is missing on the workspace host', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        isInitialized: false,
        initEnvironment: createMissingInitEnvironmentState()
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('Node.js was not found on the workspace host');
    expect(html).toContain('Install Node.js');
    expect(html).toContain('command:openshrike.openNodeInstallPage');
    expect(html).not.toContain('command:openshrike.runInitInTerminal');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('command:openshrike.refreshInitialization');
  });

  it('renders an install path when Node.js is too old on the workspace host', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        isInitialized: false,
        initEnvironment: createUnsupportedInitEnvironmentState({
          detectedNodeVersion: 'v20.12.2',
          detectedNodePath: '/usr/bin/node'
        })
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('Found Node.js v20.12.2, but OpenShrike requires 22+');
    expect(html).toContain('command:openshrike.openNodeInstallPage');
    expect(html).not.toContain('command:openshrike.runInitInTerminal');
    expect(html).toContain('command:openshrike.refreshInitialization');
  });

  it('renders a shrike CLI install path when Node.js is ready but shrike is missing', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        isInitialized: false,
        initEnvironment: createMissingShrikeInitEnvironmentState({
          detectedNodeVersion: 'v22.18.0',
          detectedNodePath: '/usr/bin/node'
        })
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('shrike CLI was not found on the workspace host');
    expect(html).toContain('npm install -g @networkperspective/openshrike');
    expect(html).toContain('command:openshrike.installShrikeCli');
    expect(html).not.toContain('command:openshrike.openNodeInstallPage');
    expect(html).not.toContain('command:openshrike.runInitInTerminal');
    expect(html).toContain('command:openshrike.refreshInitialization');
  });

  it('renders conservative install guidance when the Node.js probe fails', () => {
    const viewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        statusLabel: 'Initialization required',
        isInitialized: false,
        initEnvironment: createErrorInitEnvironmentState()
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('Could not verify Node.js and shrike CLI on the workspace host');
    expect(html).toContain('<code>shrike --version</code>');
    expect(html).toContain('command:openshrike.refreshInitialization');
    expect(html).not.toContain('command:openshrike.openNodeInstallPage');
    expect(html).not.toContain('command:openshrike.runInitInTerminal');
  });

  it('keeps zero-complete cancelled scans out of the fully scanned copy', () => {
    const state = createScanStateFromResults({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace',
      statusKind: 'cancelled',
      statusLabel: 'Scan cancelled',
      generatedAt: new Date('2026-05-20T10:00:00.000Z'),
      durationMs: 1200,
      scopeLabel: 'full repository',
      selectionLabel: 'shared-baseline',
      runtimeMode: 'native',
      parallelism: 'auto',
      totalChecks: 25,
      checkIds: Array.from({length: 25}, (_, index) => `check-${index + 1}`),
      checks: [],
      titlesByCheckId: {},
      checkMarkdownPathsByCheckId: {},
      activeOperationLabel: 'Scan cancelled',
      outputLines: [],
      warnings: [],
      lastScanPath: '/tmp/workspace/.openshrike/last-scan.md',
      canCancel: false
    });
    const viewModel = buildScanViewModel({
      state,
      selectedFindingId: null,
      sortMode: 'status'
    });
    const html = renderSummaryHtml(viewModel);

    expect(html).toContain('25 total checks ready');
    expect(html).not.toContain('25 total checks scanned');
  });
});

describe('VS Code checks HTML', () => {
  it('renders a flat findings list without an internal header', () => {
    const viewModel = buildScanViewModel({
      state: createSampleScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace'
      }),
      selectedFindingId: 'BP-SEC-001',
      sortMode: 'status'
    });
    const html = renderChecksHtml(viewModel);

    expect(html).toContain('command:openshrike.selectFinding');
    expect(html).toContain('BP-SEC-001');
    expect(html).not.toContain('BP-SEC-001-BOUNDARY-INPUT-VALIDATION');
    expect(html).not.toContain('Checks (10)');
    expect(html).not.toContain('Sort: Status');
    expect(html).not.toContain('Status</a>');
    expect(html).not.toContain('Failed');
    expect(html).toContain('is-selected');
  });
});

describe('VS Code extension model', () => {
  it('keeps state isolated from callers and returned findings', () => {
    const state = createSampleScanState();
    const model = new OpenShrikeExtensionModel(state, 'BP-SEC-001');
    const before = model.getState();
    state.warnings.push('external change');
    model.getSelectedFinding()!.remediation.push('external change');
    model.getSortedFindings()[0]!.evidence.length = 0;
    const view = model.getViewModel();
    view.counts.total = -1;
    view.selectedFinding!.remediation.push('external change');
    expect(model.getState()).toEqual(before);
  });
});

describe('VS Code checks view', () => {
  it('moves the visible count into the container title', () => {
    const model = new OpenShrikeExtensionModel(createSampleScanState(), 'BP-SEC-001');
    const provider = new OpenShrikeChecksViewProvider(model);
    const webviewView = {
      title: 'Checks',
      webview: {
        options: {},
        html: ''
      }
    };

    provider.resolveWebviewView(webviewView as never);

    expect(webviewView.title).toBe('Checks (10)');
    expect(webviewView.webview.options).toEqual({enableCommandUris: true});
    expect(webviewView.webview.html).not.toContain('Checks (10)');
    expect(webviewView.webview.html).not.toContain('Sort: Status');

    provider.dispose();
  });
});

describe('VS Code view model', () => {
  it('builds flat findings for multiple extension surfaces', () => {
    const state = createSampleScanState({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace'
    });
    const viewModel = buildScanViewModel({
      state,
      selectedFindingId: 'BP-SEC-001',
      sortMode: 'status'
    });

    expect(viewModel.items.slice(0, 2).map(item => item.id)).toEqual(['BP-SEC-001', 'TS-ARCH-001']);
    expect(viewModel.items[0]?.idLabel).toBe('BP-SEC-001');
    expect(viewModel.selectedFinding?.id).toBe('BP-SEC-001');
    expect(viewModel.statusBarText).toBe('$(sync~spin) OpenShrike: 24/24');
    expect(viewModel.canCancel).toBe(false);
  });

  it('marks uninitialized repositories in the status bar copy', () => {
    const state = createEmptyScanState({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace',
      statusLabel: 'Initialization required',
      activeOperationLabel: 'Run `shrike init` in the integrated terminal to initialize this repository.',
      isInitialized: false,
      initEnvironment: createMissingInitEnvironmentState()
    });
    const viewModel = buildScanViewModel({
      state,
      selectedFindingId: null,
      sortMode: 'status'
    });

    expect(viewModel.statusBarText).toBe('$(warning) OpenShrike: Init Required');
    expect(viewModel.statusBarTooltip).toContain('Repository not initialized for OpenShrike.');
    expect(viewModel.statusBarTooltip).toContain('Node.js 22+ was not found on the workspace host.');
    expect(viewModel.isInitialized).toBe(false);
  });

  it('maps init-environment gating flags into the view model', () => {
    const readyViewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        isInitialized: false,
        initEnvironment: createReadyInitEnvironmentState({
          detectedNodeVersion: 'v22.18.0',
          detectedNodePath: '/usr/bin/node',
          detectedShrikePath: '/usr/bin/shrike'
        })
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const cliMissingViewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        isInitialized: false,
        initEnvironment: createMissingShrikeInitEnvironmentState({
          detectedNodeVersion: 'v22.18.0',
          detectedNodePath: '/usr/bin/node'
        })
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });
    const missingViewModel = buildScanViewModel({
      state: createEmptyScanState({
        workspaceName: 'Workspace',
        workspacePath: '/tmp/workspace',
        isInitialized: false,
        initEnvironment: createMissingInitEnvironmentState()
      }),
      selectedFindingId: null,
      sortMode: 'status'
    });

    expect(readyViewModel.canRunInit).toBe(true);
    expect(readyViewModel.showInstallNodeAction).toBe(false);
    expect(readyViewModel.showInstallShrikeAction).toBe(false);
    expect(cliMissingViewModel.canRunInit).toBe(false);
    expect(cliMissingViewModel.showInstallNodeAction).toBe(false);
    expect(cliMissingViewModel.showInstallShrikeAction).toBe(true);
    expect(missingViewModel.canRunInit).toBe(false);
    expect(missingViewModel.showInstallNodeAction).toBe(true);
    expect(missingViewModel.showInstallShrikeAction).toBe(false);
  });
});

describe('VS Code summary view', () => {
  it('notifies visibility hooks when the summary view resolves and regains focus', () => {
    const onDidResolve = vi.fn();
    const onDidChangeVisibility = vi.fn();
    const model = new OpenShrikeExtensionModel(createSampleScanState(), 'BP-SEC-001');
    const provider = new OpenShrikeSummaryViewProvider(model, {
      onDidResolve,
      onDidChangeVisibility
    });
    let onVisibilityChange: (() => void) | undefined;
    const webviewView = {
      visible: true,
      webview: {
        options: {},
        html: ''
      },
      onDidChangeVisibility(listener: () => void) {
        onVisibilityChange = listener;
        return {
          dispose() {}
        };
      }
    };

    provider.resolveWebviewView(webviewView as never);

    expect(onDidResolve).toHaveBeenCalledWith(true);

    webviewView.visible = false;
    onVisibilityChange?.();
    expect(onDidChangeVisibility).toHaveBeenLastCalledWith(false);

    webviewView.visible = true;
    onVisibilityChange?.();
    expect(onDidChangeVisibility).toHaveBeenLastCalledWith(true);

    provider.dispose();
  });
});

describe('VS Code detail HTML', () => {
  it('renders the selected finding details and escapes unsafe content', async () => {
    const viewModel = buildScanViewModel({
      state: createSampleScanState({
        workspaceName: '<workspace>',
        workspacePath: '/tmp/workspace'
      }),
      selectedFindingId: 'BP-SEC-001',
      sortMode: 'status'
    });
    const html = await renderFindingDetailHtml({
      viewModel
    });

    expect(html).toContain('External input is validated at trust boundaries');
    expect(html).toContain('&lt;workspace&gt;');
    expect(html).not.toContain('<workspace>');
    expect(html).toContain('>Open Check Markdown<');
    expect(html).toContain('>Open Last Scan Snapshot<');
    expect(html).toContain('>Recheck<');
    expect(html).toContain('>Auto-Fix<');
    expect(html).toContain('class="hero-head"');
    expect(html).toContain('processUserData');
    expect(html).toContain('database.users.insert');
    expect(html).toContain('openshrike.openEvidence');
    expect(html).toContain('src/api/handlers.ts:42');
    expect(html).toContain('The handler casts request data into an internal payload type before a validation schema runs.');
  });

  it('keeps recheck available but disables auto-fix for pending findings', async () => {
    const state = createScanStateFromResults({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace',
      statusKind: 'idle',
      statusLabel: 'Ready to scan',
      generatedAt: null,
      durationMs: null,
      scopeLabel: 'uncommitted changes',
      selectionLabel: 'check-a',
      runtimeMode: 'native',
      parallelism: 'auto',
      totalChecks: 1,
      checkIds: ['check-a'],
      checks: [],
      titlesByCheckId: {
        'check-a': 'Check A'
      },
      checkMarkdownPathsByCheckId: {
        'check-a': '.openshrike/checks/check-a.md'
      },
      activeOperationLabel: 'Run OpenShrike: Run Scan or Load Last Scan.',
      outputLines: [],
      warnings: [],
      lastScanPath: '/tmp/workspace/.openshrike/last-scan.md',
      canCancel: false
    });
    const viewModel = buildScanViewModel({
      state,
      selectedFindingId: 'check-a',
      sortMode: 'status'
    });
    const html = await renderFindingDetailHtml({viewModel});

    expect(viewModel.selectedFinding?.status).toBe('pending');
    expect(viewModel.selectedFinding?.canRecheck).toBe(true);
    expect(viewModel.selectedFinding?.canFix).toBe(false);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('command:openshrike.recheckFinding');
    expect(html).not.toContain('command:openshrike.fixFinding');
  });

  it('uses an untruncated lead summary in the detail header', async () => {
    const longSentence = 'Outbound OpenCode client calls are wrapped with withTimeoutSignal, which creates an AbortController, applies a bounded deadline to every request path, and keeps startup and shutdown hooks on the same explicit timeout model without leaving any unbounded outbound network path in scope.';
    const truncatedSummary = `${longSentence.slice(0, 177)}...`;
    const state = createScanStateFromResults({
      workspaceName: 'Workspace',
      workspacePath: '/tmp/workspace',
      statusKind: 'completed',
      statusLabel: 'Scan complete',
      generatedAt: new Date('2026-05-20T10:00:00.000Z'),
      durationMs: 1200,
      scopeLabel: 'full repository',
      selectionLabel: 'shared-baseline',
      runtimeMode: 'native',
      parallelism: 'auto',
      totalChecks: 1,
      checkIds: ['javascript-rel-001-http-requests-have-abort-or-timeout'],
      checks: [
        {
          id: 'javascript-rel-001-http-requests-have-abort-or-timeout',
          version: '1',
          status: 'pass',
          confidence: 'HIGH',
          evidence: [],
          rationale: longSentence,
          remediation: []
        }
      ],
      titlesByCheckId: {
        'javascript-rel-001-http-requests-have-abort-or-timeout':
          'Outbound HTTP requests have explicit cancellation or timeout'
      },
      checkMarkdownPathsByCheckId: {},
      activeOperationLabel: 'Scan complete',
      outputLines: [],
      warnings: [],
      lastScanPath: '/tmp/workspace/.openshrike/last-scan.md',
      canCancel: false
    });
    const viewModel = buildScanViewModel({
      state,
      selectedFindingId: 'javascript-rel-001-http-requests-have-abort-or-timeout',
      sortMode: 'status'
    });
    const html = await renderFindingDetailHtml({viewModel});

    expect(viewModel.selectedFinding?.summary).toBe(truncatedSummary);
    expect(viewModel.selectedFinding?.detailSummary).toBe(longSentence);
    expect(html).toContain(longSentence);
    expect(html).toContain('class="hero-copy"');
    expect(html).not.toContain(truncatedSummary);
  });

  it('renders real source snippets for live evidence and suppresses duplicate path copy', async () => {
    const workspacePath = await fs.mkdtemp(path.join(os.tmpdir(), 'openshrike-evidence-'));

    try {
      const sourceFilePath = path.join(workspacePath, 'src/api/handlers.ts');
      await fs.mkdir(path.dirname(sourceFilePath), {recursive: true});
      await fs.writeFile(sourceFilePath, [
        'export async function process(req: Request) {',
        '  const payload = req.body;',
        '  return validate(payload);',
        '}'
      ].join('\n'));

      const state = createScanStateFromResults({
        workspaceName: 'Workspace',
        workspacePath,
        statusKind: 'completed',
        statusLabel: 'Scan complete',
        generatedAt: new Date('2026-05-20T10:00:00.000Z'),
        durationMs: 1200,
        scopeLabel: 'full repository',
        selectionLabel: 'shared-baseline',
        runtimeMode: 'native',
        parallelism: 'auto',
        totalChecks: 1,
        checkIds: ['bp-sec-001-boundary-input-validation'],
        checks: [
          {
            id: 'bp-sec-001-boundary-input-validation',
            version: '1',
            status: 'fail',
            confidence: 'HIGH',
            evidence: ['src/api/handlers.ts:2'],
            rationale: 'Validation is missing at the request boundary.',
            remediation: ['Validate the request before using it.']
          }
        ],
        titlesByCheckId: {
          'bp-sec-001-boundary-input-validation': 'Boundary input validation'
        },
        checkMarkdownPathsByCheckId: {
          'bp-sec-001-boundary-input-validation': path.join(
            workspacePath,
            '.openshrike/checks/bp-sec-001-boundary-input-validation.md'
          )
        },
        activeOperationLabel: 'Scan complete',
        outputLines: [],
        warnings: [],
        lastScanPath: path.join(workspacePath, '.openshrike/last-scan.md'),
        canCancel: false
      });
      const viewModel = buildScanViewModel({
        state,
        selectedFindingId: 'bp-sec-001-boundary-input-validation',
        sortMode: 'status'
      });
      const html = await renderFindingDetailHtml({viewModel});

      expect(html).toContain('const payload = req.body;');
      expect(html).toContain('return validate(payload);');
      expect(html).toContain('src/api/handlers.ts:2');
      expect(html).not.toContain('class="evidence-copy">src/api/handlers.ts:2<');
    } finally {
      await fs.rm(workspacePath, {recursive: true, force: true});
    }
  });
});
