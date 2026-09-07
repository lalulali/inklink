/**
 * Tests for streaming throttle and typing debounce behavior
 */

describe('Streaming Throttle & Fast Typing Optimization', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('emits the first keystroke immediately on leading edge after idle', () => {
    const emitted: string[] = [];
    let contentThrottleTimer: any = null;
    let lastContentSendTime = 0;
    let lastSentContent: string | undefined;
    let pendingContent: string | undefined;
    const CONTENT_THROTTLE_MS = 50;

    const flush = () => {
      if (pendingContent === undefined || pendingContent === lastSentContent) return;
      lastSentContent = pendingContent;
      lastContentSendTime = Date.now();
      emitted.push(pendingContent);
      pendingContent = undefined;
    };

    const handleDocumentChange = (content: string) => {
      pendingContent = content;
      const now = Date.now();
      const elapsed = now - lastContentSendTime;

      if (elapsed >= CONTENT_THROTTLE_MS) {
        if (contentThrottleTimer) {
          clearTimeout(contentThrottleTimer);
          contentThrottleTimer = null;
        }
        flush();
      } else if (!contentThrottleTimer) {
        const remaining = CONTENT_THROTTLE_MS - elapsed;
        contentThrottleTimer = setTimeout(() => {
          contentThrottleTimer = null;
          flush();
        }, remaining);
      }
    };

    // First keystroke
    handleDocumentChange('H');
    expect(emitted).toEqual(['H']); // Immediate leading edge

    // Fast typing: 'e', 'l', 'l', 'o' at 10ms intervals
    jest.advanceTimersByTime(10);
    handleDocumentChange('He');

    jest.advanceTimersByTime(10);
    handleDocumentChange('Hel');

    jest.advanceTimersByTime(10);
    handleDocumentChange('Hell');

    jest.advanceTimersByTime(10);
    handleDocumentChange('Hello');

    // At 40ms from start, still within 50ms throttle window
    expect(emitted).toEqual(['H']);

    // Advance 10ms more to reach 50ms
    jest.advanceTimersByTime(10);
    expect(emitted).toEqual(['H', 'Hello']);
  });

  test('coalesces 50 rapid keystrokes into throttled updates without losing final state', () => {
    const emitted: string[] = [];
    let contentThrottleTimer: any = null;
    let lastContentSendTime = 0;
    let lastSentContent: string | undefined;
    let pendingContent: string | undefined;
    const CONTENT_THROTTLE_MS = 50;

    const flush = () => {
      if (pendingContent === undefined || pendingContent === lastSentContent) return;
      lastSentContent = pendingContent;
      lastContentSendTime = Date.now();
      emitted.push(pendingContent);
      pendingContent = undefined;
    };

    const handleDocumentChange = (content: string) => {
      pendingContent = content;
      const now = Date.now();
      const elapsed = now - lastContentSendTime;

      if (elapsed >= CONTENT_THROTTLE_MS) {
        if (contentThrottleTimer) {
          clearTimeout(contentThrottleTimer);
          contentThrottleTimer = null;
        }
        flush();
      } else if (!contentThrottleTimer) {
        const remaining = CONTENT_THROTTLE_MS - elapsed;
        contentThrottleTimer = setTimeout(() => {
          contentThrottleTimer = null;
          flush();
        }, remaining);
      }
    };

    let text = '';
    // Type 50 characters at 10ms intervals (500ms total)
    for (let i = 1; i <= 50; i++) {
      text += `c`;
      handleDocumentChange(text);
      jest.advanceTimersByTime(10);
    }

    // Advance remaining trailing timer
    jest.advanceTimersByTime(100);

    // Emitted updates should be approximately 10-12 (500ms / 50ms) instead of 50
    expect(emitted.length).toBeLessThanOrEqual(12);
    expect(emitted.length).toBeGreaterThanOrEqual(9);

    // Final emitted text must match the complete 50 characters
    expect(emitted[emitted.length - 1]).toBe(text);
    expect(emitted[emitted.length - 1].length).toBe(50);
  });

  test('suppresses focusLine cursor updates during active typing', () => {
    const focusedLines: number[] = [];
    let lastDocumentChangeTime = 0;
    let lastFocusedLine: number | undefined;
    let selectionDebounceTimer: any = null;
    const SELECTION_DEBOUNCE_MS = 60;

    const handleSelectionChange = (line: number) => {
      if (Date.now() - lastDocumentChangeTime < 300) {
        return; // Suppress while typing
      }
      if (lastFocusedLine === line) {
        return;
      }
      if (selectionDebounceTimer) {
        clearTimeout(selectionDebounceTimer);
      }
      selectionDebounceTimer = setTimeout(() => {
        selectionDebounceTimer = null;
        if (Date.now() - lastDocumentChangeTime < 300) {
          return;
        }
        lastFocusedLine = line;
        focusedLines.push(line);
      }, SELECTION_DEBOUNCE_MS);
    };

    // User is typing
    lastDocumentChangeTime = Date.now();
    handleSelectionChange(5); // cursor moves to line 5
    jest.advanceTimersByTime(100);
    expect(focusedLines).toEqual([]); // Suppressed!

    // User pauses typing for 400ms (> 300ms)
    jest.advanceTimersByTime(350);

    // User navigates with arrow keys to line 10
    handleSelectionChange(10);
    jest.advanceTimersByTime(SELECTION_DEBOUNCE_MS);
    expect(focusedLines).toEqual([10]); // Allowed!

    // User presses right-arrow on same line
    handleSelectionChange(10);
    jest.advanceTimersByTime(SELECTION_DEBOUNCE_MS);
    expect(focusedLines).toEqual([10]); // Deduplicated!
  });
});
