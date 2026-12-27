import { cn } from "cn";
import { CodeBlock } from "fumadocs-ui/components/codeblock";
import type { ReactElement, ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TabsContent } from "@/components/ui/tabs";

export const CodeGroupTabContent = ({
    tabId,
    label,
    keepMounted,
    children,
    className,
}: {
    tabId: string;
    label: string;
    keepMounted?: boolean;
    children: ReactNode;
    className?: string;
}): ReactElement => {
    return (
        <TabsContent value={tabId} keepMounted={keepMounted} className="w-full">
            <CodeBlock
                className={cn(
                    "m-0! rounded-[calc(var(--radius)*0.9)]! border-0 shadow-none! p-0! w-0 min-w-full max-w-full h-full dark:bg-codeblock text-sm leading-6 transition-[height] duration-300 ease-in-out code-block-background **:ring-0 **:outline-0 **:focus:ring-0 **:focus:outline-0 bg-white dark:bg-[#111111]",
                    className,
                )}
                viewportProps={{
                    role: "group",
                    "aria-label": label,
                    className: "code-viewport",
                }}
                allowCopy={false}
                role="presentation"
                data-slot="code-group-codeblock-root"
            >
                <div
                    role="group"
                    data-slot="code-group-codeblock-content"
                    className="text-[0.8125rem] p-0! overflow-auto max-h-150 fd-scroll-container focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fd-ring code-viewport"
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: Deliberately focusable for keyboard navigation
                    tabIndex={0}
                >
                    <ScrollArea
                        role="presentation"
                        data-slot="code-group-codeblock-scrollarea"
                        className="size-full [--scroll-area-fade-size:32px] py-3.5 px-4 focus-visible:outline-1! focus-visible:-outline-offset-2 focus-visible:outline-primary dark:focus-visible:outline-primary-light base-ui-disable-scrollbar rounded-lg"
                    >
                        {children}
                    </ScrollArea>
                </div>
            </CodeBlock>
        </TabsContent>
    );
};
