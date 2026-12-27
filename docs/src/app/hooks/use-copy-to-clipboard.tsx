"use client";

import { useCallback, useRef, useState } from "react";

export const useCopyToClipboard = (delay = 2000) => {
    const [done, setDone] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const copy = useCallback(
        async (val: string) => {
            try {
                await navigator.clipboard.writeText(val);
                setDone(true);
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => setDone(false), delay);
                return true;
            } catch {
                return false;
            }
        },
        [delay],
    );

    return { copy, done };
};
