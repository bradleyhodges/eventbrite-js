"use client";

import { cn } from "cn";
import { CodeBlock as BaseCodeBlock } from "fumadocs-ui/components/codeblock";
import type { ReactNode } from "react";
import { extractComponentText } from "@/lib/extract-component-text";
import { Pre } from "./pre";

export const CodeBlock = ({
    ref: _ref,
    children,
    className,
    title,
    ...props
}: React.ComponentProps<typeof BaseCodeBlock> & {
    className?: string;
    title?: string | ReactNode;
}) => {
    const ariaLabel = title
        ? typeof title === "string"
            ? title
            : extractComponentText(title)
        : "Code example";

    return (
        <BaseCodeBlock
            {...props}
            viewportProps={{
                ...props?.viewportProps,
                role: "group",
                "aria-label": ariaLabel,
                className: cn(
                    "code-viewport shiki shiki-themes github-light vesper",
                    className,
                ),
            }}
            data-slot="code-group-codeblock-root"
        >
            <Pre data-slot="code-group-codeblock-pre">{children}</Pre>
        </BaseCodeBlock>
    );
};
