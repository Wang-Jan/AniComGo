import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIsMobile } from './useIsMobile';

const originalMatchMedia = window.matchMedia;

afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
});

describe('useIsMobile', () => {
    it('reads initial viewport state from matchMedia and reacts to changes', () => {
        let changeHandler: ((event: MediaQueryListEvent) => void) | null = null;
        const addEventListener = vi.fn((event: string, handler: (event: MediaQueryListEvent) => void) => {
            if (event === 'change') {
                changeHandler = handler;
            }
        });
        const removeEventListener = vi.fn();
        window.matchMedia = vi.fn().mockReturnValue({
            matches: true,
            media: '(max-width: 767px)',
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener,
            removeEventListener,
            dispatchEvent: vi.fn(),
        }) as unknown as typeof window.matchMedia;

        const { result, unmount } = renderHook(() => useIsMobile());
        expect(result.current).toBe(true);
        expect(addEventListener).toHaveBeenCalledWith('change', expect.any(Function));

        act(() => {
            changeHandler?.({ matches: false } as MediaQueryListEvent);
        });
        expect(result.current).toBe(false);

        unmount();
        expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    });
});
