import React, { forwardRef, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export interface AutoGrowTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minRows?: number;
}

/**
 * Notion-style auto-growing textarea that always expands to fit 100% of its wrapped content
 * on mount, on every edit, and whenever the container width changes — never clipping lines
 * or showing an internal scrollbar.
 */
export const AutoGrowTextarea = forwardRef<HTMLTextAreaElement, AutoGrowTextareaProps>(
  function AutoGrowTextarea({ minRows = 1, className = '', value, style, ...props }, forwardedRef) {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const assignRef = useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const resize = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      const nextHeight = el.scrollHeight;
      if (nextHeight > 0) {
        el.style.height = `${nextHeight}px`;
      }
    }, []);

    useLayoutEffect(() => {
      resize();
    }, [value, resize]);

    useEffect(() => {
      const el = innerRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      let lastWidth = el.clientWidth;
      const ro = new ResizeObserver(() => {
        if (el.clientWidth !== lastWidth) {
          lastWidth = el.clientWidth;
          resize();
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [resize]);

    return (
      <textarea
        ref={assignRef}
        rows={minRows}
        value={value}
        style={{ overflowY: 'hidden', ...style }}
        className={`resize-none overflow-hidden ${className}`}
        {...props}
      />
    );
  }
);
