import * as vscode from 'vscode';
import { CodePalWsClient, ConnectionState } from './ws-client';

const TYPING_THROTTLE_MS = 500;
const DIAGNOSTICS_DEBOUNCE_MS = 850;

export function activate(context: vscode.ExtensionContext): void {
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 50);
  statusBar.command = 'codepal.reconnect';
  context.subscriptions.push(statusBar);

  let enabled = getConfigBoolean('enabled', true);
  let port = getConfigNumber('port', 37421);
  let idleTimeoutMs = getConfigNumber('idleTimeoutSeconds', 60) * 1000;

  let lastTypingSentMs = 0;
  let lastErrorCount = 0;
  let isEditorIdle = false;
  let idleTimer: NodeJS.Timeout | null = null;
  let diagnosticsTimer: NodeJS.Timeout | null = null;

  const updateStatusBar = (state: ConnectionState) => {
    if (!enabled) {
      statusBar.text = '$(circle-slash) CodePal (Off)';
      statusBar.tooltip = 'CodePal Desktop bridge is paused. Click to reconnect.';
    } else if (state === 'connected') {
      statusBar.text = '$(hubot) CodePal';
      statusBar.tooltip = `Connected to CodePal Desktop on 127.0.0.1:${port}`;
    } else if (state === 'connecting') {
      statusBar.text = '$(sync~spin) CodePal';
      statusBar.tooltip = `Connecting to CodePal Desktop on 127.0.0.1:${port}...`;
    } else {
      statusBar.text = '$(plug) CodePal';
      statusBar.tooltip = `CodePal Desktop not running on :${port} (auto-reconnecting). Click to retry.`;
    }
    statusBar.show();
  };

  const client = new CodePalWsClient(port, updateStatusBar);
  client.setEnabled(enabled);
  updateStatusBar(client.connectionState);

  const resetIdleTimer = (emitActiveIfSleeping = true) => {
    if (isEditorIdle) {
      isEditorIdle = false;
      if (emitActiveIfSleeping) {
        client.sendEvent('active', { source: 'vscode' });
      }
    }
    if (idleTimer) {
      clearTimeout(idleTimer);
    }
    idleTimer = setTimeout(() => {
      isEditorIdle = true;
      client.sendEvent('sleep', { source: 'vscode-idle' });
    }, idleTimeoutMs);
  };

  resetIdleTimer(false);

  // 1. Typing -> "typing"
  const onDocChange = vscode.workspace.onDidChangeTextDocument((event) => {
    if (!enabled || event.contentChanges.length === 0) return;
    const scheme = event.document.uri.scheme;
    if (scheme !== 'file' && scheme !== 'untitled') return;

    resetIdleTimer(false);

    const now = Date.now();
    if (now - lastTypingSentMs >= TYPING_THROTTLE_MS) {
      lastTypingSentMs = now;
      client.sendEvent('typing', { source: 'editor' });
    }
  });

  // 2. Diagnostics errors -> "confused"
  const onDiagnosticsChange = vscode.languages.onDidChangeDiagnostics(() => {
    if (!enabled) return;
    if (diagnosticsTimer) {
      clearTimeout(diagnosticsTimer);
    }
    diagnosticsTimer = setTimeout(() => {
      const activeUri = vscode.window.activeTextEditor?.document.uri;
      const errorCount = activeUri
        ? countErrors(vscode.languages.getDiagnostics(activeUri))
        : countWorkspaceErrors();

      if (errorCount > 0 && errorCount >= lastErrorCount) {
        client.sendEvent('confused', {
          source: 'diagnostics',
          errorCount,
        });
      }
      lastErrorCount = errorCount;
    }, DIAGNOSTICS_DEBOUNCE_MS);
  });

  // 3. File save (with zero errors) -> "celebrate"
  const onSave = vscode.workspace.onDidSaveTextDocument((document) => {
    if (!enabled) return;
    if (document.uri.scheme !== 'file') return;

    resetIdleTimer(false);

    const errors = countErrors(vscode.languages.getDiagnostics(document.uri));
    if (errors === 0) {
      client.sendEvent('celebrate', {
        source: 'save',
        detail: 'Saved cleanly!',
      });
    } else {
      client.sendEvent('confused', {
        source: 'save',
        errorCount: errors,
      });
    }
  });

  // 4. Task / test process success -> "celebrate" (failure -> "confused")
  const onTaskEnd = vscode.tasks.onDidEndTaskProcess((event) => {
    if (!enabled) return;
    resetIdleTimer(false);

    const taskName = event.execution.task.name;
    if (event.exitCode === 0) {
      client.sendEvent('celebrate', {
        source: 'task',
        detail: `${taskName} passed!`,
      });
    } else if (typeof event.exitCode === 'number') {
      client.sendEvent('confused', {
        source: 'task',
        detail: `${taskName} failed`,
      });
    }
  });

  // 5. Track cursor & active editor activity to keep 60s idle timer accurate
  const onSelection = vscode.window.onDidChangeTextEditorSelection(() => {
    if (!enabled) return;
    resetIdleTimer(true);
  });

  const onActiveEditor = vscode.window.onDidChangeActiveTextEditor((editor) => {
    if (!enabled) return;
    resetIdleTimer(true);
    if (editor) {
      lastErrorCount = countErrors(vscode.languages.getDiagnostics(editor.document.uri));
    }
  });

  // 6. React to live settings updates
  const onConfigChange = vscode.workspace.onDidChangeConfiguration((e) => {
    if (!e.affectsConfiguration('codepal')) return;
    enabled = getConfigBoolean('enabled', true);
    port = getConfigNumber('port', 37421);
    idleTimeoutMs = getConfigNumber('idleTimeoutSeconds', 60) * 1000;

    client.setPort(port);
    client.setEnabled(enabled);
    updateStatusBar(client.connectionState);
    resetIdleTimer(false);
  });

  // 7. Commands
  const reconnectCmd = vscode.commands.registerCommand('codepal.reconnect', () => {
    if (!enabled) {
      enabled = true;
      client.setEnabled(true);
    } else {
      client.reconnectNow();
    }
    updateStatusBar(client.connectionState);
  });

  const toggleCmd = vscode.commands.registerCommand('codepal.toggle', () => {
    enabled = !enabled;
    client.setEnabled(enabled);
    updateStatusBar(client.connectionState);
  });

  const celebrateCmd = vscode.commands.registerCommand('codepal.celebrate', () => {
    client.sendEvent('celebrate', { source: 'command', detail: 'Woohoo!' });
  });

  context.subscriptions.push(
    onDocChange,
    onDiagnosticsChange,
    onSave,
    onTaskEnd,
    onSelection,
    onActiveEditor,
    onConfigChange,
    reconnectCmd,
    toggleCmd,
    celebrateCmd,
    {
      dispose: () => {
        if (idleTimer) clearTimeout(idleTimer);
        if (diagnosticsTimer) clearTimeout(diagnosticsTimer);
        client.dispose();
      },
    }
  );
}

export function deactivate(): void {
  // All disposables are cleaned up via context.subscriptions
}

function countErrors(diagnostics: readonly vscode.Diagnostic[]): number {
  let count = 0;
  for (const d of diagnostics) {
    if (d.severity === vscode.DiagnosticSeverity.Error) {
      count += 1;
    }
  }
  return count;
}

function countWorkspaceErrors(): number {
  let count = 0;
  for (const [, diags] of vscode.languages.getDiagnostics()) {
    count += countErrors(diags);
  }
  return count;
}

function getConfigBoolean(key: string, fallback: boolean): boolean {
  return vscode.workspace.getConfiguration('codepal').get<boolean>(key, fallback);
}

function getConfigNumber(key: string, fallback: number): number {
  return vscode.workspace.getConfiguration('codepal').get<number>(key, fallback);
}
