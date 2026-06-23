import { useEffect, useState } from 'react';

/**
 * Returns the current epoch ms and re-updates every `intervalMs`.
 * Useful for navbar clocks without full page refresh. Syncs immediately when tab becomes visible.
 */
export function useNow(intervalMs = 1000) {
    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        const bump = () => setNowMs(Date.now());
        const id = setInterval(bump, intervalMs);
        const onVis = () => {
            if (document.visibilityState === 'visible') bump();
        };
        document.addEventListener('visibilitychange', onVis);
        return () => {
            clearInterval(id);
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [intervalMs]);

    return nowMs;
}
