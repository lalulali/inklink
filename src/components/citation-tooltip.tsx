/**
 * Feature: Citation Tooltip
 * Purpose: Displays footnote text when a citation link is clicked, rendering markdown links as clickable links
 * Dependencies: React hooks, VS Code API (for file link opening)
 */

"use client";

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { cn } from '@/lib/utils';
import { getVsCodeApi } from '@/platform/vscode/vscode-api';

interface TooltipState {
  text: string;
  citationId: string;
}

/** Split footnote text into plain-text and markdown-link parts */
function parseLinks(text: string): Array<{ text?: string; label?: string; url?: string }> {
  const parts: Array<{ text?: string; label?: string; url?: string }> = [];
  const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ label: m[1], url: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Friendly display for file:// URLs: strip scheme + fragment (incl. ranges), show line number(s) */
function displayLabel(url: string): string {
  if (url.startsWith('file://')) {
    const line = url.match(/#L(\d+)(?:-L(\d+))?/);
    let p = url.slice(7);
    try { p = decodeURIComponent(p); } catch { /* keep raw */ }
    p = p.replace(/#L\d+(?:-L\d+)?/, '');
    const name = p.split('/').pop() || p;
    if (!line) return name;
    return line[2] ? `${name}:${line[1]}-${line[2]}` : `${name}:${line[1]}`;
  }
  return url;
}

function isInVSCode(): boolean {
  return typeof (window as any).acquireVsCodeApi === 'function';
}

function openLink(url: string) {
  if (isInVSCode()) {
    getVsCodeApi().postMessage({ command: 'openLink', url });
  } else if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('mailto:')) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    // file:// cannot be opened by the browser — copy path as a fallback
    navigator.clipboard?.writeText(url).catch(() => {});
  }
}

export function CitationTooltip() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideTooltip = useCallback(() => {
    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    setIsVisible(false);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setTooltip(null);
    }, 200);
  }, []);

  useEffect(() => {
    const handleCitation = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.text) {
        if (hideTimerRef.current) {
          clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
        setTooltip({ text: detail.text, citationId: detail.citationId });
        setIsVisible(true);
        setCopied(false);
        autoHideTimerRef.current = setTimeout(hideTooltip, 6000);
      }
    };

    window.addEventListener('inklink-citation-tooltip', handleCitation);
    return () => {
      window.removeEventListener('inklink-citation-tooltip', handleCitation);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
    };
  }, [hideTooltip]);

  if (!tooltip) return null;

  const parts = parseLinks(tooltip.text);

  return (
    <div
      className={cn(
        "absolute bottom-16 left-1/2 -translate-x-1/2 z-50 max-w-md transition-all duration-200",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
      )}
    >
      <div
        className="rounded-lg border bg-popover px-4 py-3 shadow-lg"
        onClick={hideTooltip}
      >
        <div className="flex items-start gap-2">
          <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold shrink-0 mt-0.5">
            {tooltip.citationId}
          </span>
          <p className="text-xs text-popover-foreground leading-relaxed whitespace-pre-wrap">
            {parts.map((part, i) => {
              if (part.url !== undefined) {
                const url = part.url;
                const isFile = url.startsWith('file://');
                return (
                  <a
                    key={i}
                    href={url}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (!isInVSCode() && isFile) {
                        navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {});
                      } else {
                        openLink(url);
                      }
                    }}
                    className={cn(
                      "font-medium underline underline-offset-2 transition-opacity hover:opacity-80",
                      isFile ? "text-blue-500 dark:text-blue-400" : "text-blue-600 dark:text-blue-300"
                    )}
                    title={url}
                  >
                    {isFile ? displayLabel(url) : (part.label || displayLabel(url))}
                  </a>
                );
              }
              return <span key={i}>{part.text}</span>;
            })}
          </p>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5 text-right">
          {copied ? "File path copied" : "Click to dismiss"}
        </p>
      </div>
    </div>
  );
}
