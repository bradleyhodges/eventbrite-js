"use client";

import { IconCheck, IconClipboard } from "@tabler/icons-react";
import { cn } from "cn";
import type { ReactElement, ReactNode } from "react";
import { useCopyToClipboard } from "@/app/hooks/use-copy-to-clipboard";

export const ReferenceHeaderCopyButton = ({
    text,
    children,
}: {
    text: string;
    children?: ReactNode;
}): ReactElement => {
    const { copy, done } = useCopyToClipboard();

    return (
        <button
            className="flex w-full flex-col space-y-4 relative group/signatures cursor-pointer"
            aria-label="Copy contents to the clipboard"
            type="button"
            onClick={() => copy(text)}
            aria-pressed={done}
            data-slot="copy-root"
        >
            {children}

            <div
                className={cn(
                    "size-8 z-10 opacity-0 group-hover/signatures:opacity-100 select-none flex items-center justify-center transition-all ease-in-out cursor-pointer rounded-md group/copy-button group-hover/signatures:bg-gray-100 dark:group-hover/signatures:bg-gray-800",
                    "absolute top-2 right-3",
                )}
                data-slot="copy-button"
            >
                {done ? (
                    <IconCheck
                        className="size-4 shrink-0 text-green-600 transition-colors"
                        stroke={2}
                    />
                ) : (
                    <IconClipboard
                        className="size-4 shrink-0 text-gray-500 dark:text-white/50 group-hover/copy-button:text-gray-800 dark:group-hover/copy-button:text-white transition-colors"
                        stroke={2}
                    />
                )}
            </div>
        </button>
    );
};
