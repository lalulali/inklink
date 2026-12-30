import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { globalState } from '@core/state/state-manager';
import { Canvas } from '@components/canvas';
import { Minimap } from '@components/minimap';
import { SearchPanel } from '@components/search-panel';
import { KeyboardHandler } from '@components/keyboard-handler';
import { Toolbar } from '@components/toolbar';
import { Toaster } from '@components/ui/toaster';
import { StatusBar } from '@components/status-bar';
import { CitationTooltip } from '@components/citation-tooltip';
import { WebPlatformProvider } from '@/platform/web/web-platform-context';
import { ThemeProvider } from 'next-themes';
import { createMarkdownParser } from '@/core/parser/markdown-parser';
import { ColorManager } from '@/core/theme/color-manager';
import { AppReferenceDialog } from '@/components/app-reference-dialog';
import { ExportDialog } from '@/components/export-dialog';
import { SettingsDialog } from '@/components/settings-dialog';

// Polyfill process.env for libraries that expect it
if (typeof window !== 'undefined' && !window.process) {
    (window as any).process = { env: {} };
}

// CSS relative to the webview root
import './index.css';

import { getVsCodeApi } from '@platform/vscode';

import { ImageOverlay } from '@/components/image-overlay';

const markdownParser = createMarkdownParser();

/**
 * VS Code Webview Entry Component
 * Reuses core Inklink components but connects to the extension host
 * instead of the local file system.
 */
const App = () => {
    const [isReady, setIsReady] = useState(false);
    const pendingMessageRef = React.useRef<any>(null);
    const contentRafRef = React.useRef<number | null>(null);
    const lastSavedUriRef = React.useRef<string | null>(null);

    useEffect(() => {
        // Initialize VS Code API
        const vscode = getVsCodeApi();

        const processContent = (message: any) => {
            const currentState = globalState.getState();
            if (currentState.markdown === message.content && currentState.tree !== null) {
                return;
            }

            let tree = null;
            try {
                tree = markdownParser.parse(message.content);
                
                // PRESERVE COLLAPSED STATES
                if (currentState.tree && tree) {
                    const states = new Map<string, { collapsed: boolean; codeBlocks?: boolean[]; quoteBlocks?: boolean[]; tableBlocks?: boolean[] }>();
                    const traverseOld = (n: any) => {
                        states.set(n.id, {
                            collapsed: n.collapsed,
                            codeBlocks: n.metadata?.codeBlocks?.map((b: any) => b.expanded),
                            quoteBlocks: n.metadata?.quoteBlocks?.map((b: any) => b.expanded),
                            tableBlocks: n.metadata?.tableBlocks?.map((b: any) => b.expanded),
                        });
                        n.children?.forEach(traverseOld);
                    };
                    traverseOld(currentState.tree);

                    const traverseNew = (n: any) => {
                        if (states.has(n.id)) {
                            const oldState = states.get(n.id)!;
                            n.collapsed = oldState.collapsed;

                            if (oldState.codeBlocks && n.metadata?.codeBlocks) {
                                n.metadata.codeBlocks.forEach((b: any, i: number) => {
                                    if (oldState.codeBlocks![i] !== undefined) {
                                        b.expanded = oldState.codeBlocks![i];
                                    }
                                });
                            }

                            if (oldState.quoteBlocks && n.metadata?.quoteBlocks) {
                                n.metadata.quoteBlocks.forEach((b: any, i: number) => {
                                    if (oldState.quoteBlocks![i] !== undefined) {
                                        b.expanded = oldState.quoteBlocks![i];
                                    }
                                });
                            }

                            if (oldState.tableBlocks && n.metadata?.tableBlocks) {
                                n.metadata.tableBlocks.forEach((b: any, i: number) => {
                                    if (oldState.tableBlocks![i] !== undefined) {
                                        b.expanded = oldState.tableBlocks![i];
                                    }
                                });
                            }
                        }
                        n.children?.forEach(traverseNew);
                    };
                    traverseNew(tree);
                }

                ColorManager.assignBranchColors(tree);
            } catch (e) {
                // If empty, tree remains null which triggers the empty state UI
                console.log('Inklink: Content is empty or invalid, showing empty state');
            }

            globalState.setState({ 
                markdown: message.content,
                tree: tree,
                currentFile: { 
                    handle: undefined, 
                    path: message.fileName,
                    name: message.fileName.split('/').pop() || ''
                }
            });

            // Save state for VS Code to restore after restart (only when fileUri changes)
            if (message.fileUri && message.fileUri !== lastSavedUriRef.current) {
                lastSavedUriRef.current = message.fileUri;
                vscode.setState({ fileUri: message.fileUri });
            }
        };

        // Listen for messages from the extension host
        const handleMessage = (event: MessageEvent) => {
            const message = event.data;
            switch (message.command) {
                case 'setContent': {
                    pendingMessageRef.current = message;
                    if (contentRafRef.current === null) {
                        contentRafRef.current = requestAnimationFrame(() => {
                            contentRafRef.current = null;
                            if (pendingMessageRef.current) {
                                const msg = pendingMessageRef.current;
                                pendingMessageRef.current = null;
                                processContent(msg);
                            }
                        });
                    }
                    break;
                }
                case 'setLayout': {
                    globalState.setState({ layoutDirection: message.direction as any });
                    break;
                }
                case 'focusLine': {
                    window.dispatchEvent(new CustomEvent('inklink-canvas-focus-node', { 
                        detail: { lineIndex: message.line } 
                    }));
                    break;
                }
            }
        };

        const handleEditorToggleEvent = () => {
            vscode.postMessage({ command: 'openInEditor' });
        };

        const handleEditorRevealEvent = (e: any) => {
            const sourceLine = e.detail.sourceLine;
            if (typeof sourceLine === 'number' && sourceLine >= 0) {
                vscode.postMessage({ command: 'revealLine', line: sourceLine });
            }
        };

        window.addEventListener('message', handleMessage);
        window.addEventListener('inklink-editor-toggle', handleEditorToggleEvent);
        window.addEventListener('inklink-editor-reveal', handleEditorRevealEvent);

        // Signal to host that we are ready
        vscode.postMessage({ command: 'ready' });
        setIsReady(true);

        return () => {
            if (contentRafRef.current !== null) {
                cancelAnimationFrame(contentRafRef.current);
                contentRafRef.current = null;
            }
            window.removeEventListener('message', handleMessage);
            window.removeEventListener('inklink-editor-toggle', handleEditorToggleEvent);
            window.removeEventListener('inklink-editor-reveal', handleEditorRevealEvent);
        };
    }, []);

    if (!isReady) return null;

    return (
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <WebPlatformProvider>
                <main className="vscode-webview flex w-full flex-col h-screen overflow-hidden bg-background text-foreground select-none">
                    {/* Toolbar for the webview (simplified or customized for VS Code) */}
                    <Toolbar 
                        onToggleEditor={() => {
                            const vscode = getVsCodeApi();
                            vscode.postMessage({ command: 'openInEditor' });
                        }} 
                        editorVisible={false} 
                    />
                    
                    <div className="relative flex-1 overflow-hidden">
                        {/* SVG Drawing Surface */}
                        <Canvas />

                        {/* Overlays */}
                        <SearchPanel />
                        <Minimap />
                        <CitationTooltip />
                    </div>

                    <StatusBar />

                    <KeyboardHandler />
                    <Toaster />

                    {/* Dialogs and Drawers */}
                    <AppReferenceDialog />
                    <ExportDialog />
                    <SettingsDialog />
                    <ImageOverlay />
                </main>
            </WebPlatformProvider>
        </ThemeProvider>
    );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
