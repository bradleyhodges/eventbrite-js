"use client";

import { IconCheck, IconClipboard } from "@tabler/icons-react";
import type { ReactElement } from "react";
import { useCopyToClipboard } from "@/app/hooks/use-copy-to-clipboard";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";

export const CopyButton = ({ json }: { json: string }): ReactElement => {
    const { copy, done } = useCopyToClipboard();

    return (
        <Tooltip>
            <TooltipTrigger
                className="code-block-copy-button z-10 select-none"
                delay={300}
            >
                <button
                    className="size-6.5 flex items-center justify-center transition-all duration-300 ease-in-out cursor-pointer rounded-md group/copy-button [.code-block_[data-floating-buttons]_&]:bg-gray-100 dark:[.code-block_[data-floating-buttons]_&]:bg-gray-800 [.code-block:has([data-fade-overlay])_[data-floating-buttons]_&]:bg-transparent dark:[.code-block:has([data-fade-overlay])_[data-floating-buttons]_&]:bg-transparent"
                    data-testid="copy-code-button"
                    aria-label="Copy the contents from the code block"
                    type="button"
                    onClick={() => copy(json)}
                    aria-pressed={done}
                >
                    {done ? (
                        <IconCheck
                            className="size-4 shrink-0 text-green-600"
                            stroke={2}
                        />
                    ) : (
                        <IconClipboard
                            className="size-4 shrink-0 text-gray-400 group-hover/copy-button:text-gray-500 dark:text-white/40 dark:group-hover/copy-button:text-white/60"
                            stroke={2}
                        />
                    )}
                </button>
            </TooltipTrigger>

            <TooltipContent>Copy to clipboard</TooltipContent>
        </Tooltip>
    );
};
