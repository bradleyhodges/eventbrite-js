"use client";

import {
    type MouseEvent,
    type ReactElement,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from "react";

/**
 * Delegate copy actions so a large server-rendered field tree needs one listener.
 * Native buttons keep keyboard activation and focus on the selected field.
 *
 * @param props - Content containing buttons with an explicit `data-copy-text` value.
 *
 * @returns The content and one accessible clipboard status message.
 */
export const CopyScope = ({
    children,
}: {
    children: ReactNode;
}): ReactElement => {
    const [status, setStatus] = useState("");
    const copied = useRef<HTMLButtonElement | null>(null);
    const request = useRef(0);
    const timer = useRef<number | undefined>(undefined);

    // Prevent a late clipboard result from updating a page after navigation
    useEffect(
        () => () => {
            request.current += 1;
            window.clearTimeout(timer.current);
        },
        [],
    );

    /** Report success only when the browser has accepted the write. */
    const copy = async (event: MouseEvent<HTMLDivElement>): Promise<void> => {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest<HTMLButtonElement>(
            "button[data-copy-text]",
        );
        const text = button?.dataset.copyText;
        if (!button || !text) return;
        if (copied.current) delete copied.current.dataset.copied;

        // Only the latest click should control the feedback and its lifetime
        const id = ++request.current;
        window.clearTimeout(timer.current);
        setStatus("");
        let message: string;
        try {
            await navigator.clipboard.writeText(text);
            if (
                id === request.current &&
                button.classList.contains("field-copy")
            ) {
                copied.current = button;
                button.dataset.copied = "";
            }
            message = "Copied to clipboard.";
        } catch {
            message = "Clipboard unavailable. Select the text to copy it.";
        }

        if (id !== request.current) return;
        setStatus(message);
        timer.current = window.setTimeout(() => {
            delete button.dataset.copied;
            copied.current = null;
            setStatus("");
        }, 2600);
    };

    return (
        <div onClickCapture={copy}>
            {children}

            <output className="copy-feedback sr-only" aria-live="polite">
                {status}
            </output>
        </div>
    );
};
