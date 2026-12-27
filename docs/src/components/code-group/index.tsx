"use client";

import { cn } from "cn";
import {
    Children,
    isValidElement,
    type ReactElement,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from "react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyButton } from "./copy-button";

export type CodeGroupTab = {
    id: string;
    label: ReactNode;
};

export const CodeGroup = ({
    children,
    tabs,
    defaultTab,
    activateOnFocus,
    copyText,
    copyTexts,
    title = "Request",
    type = "input",
    "data-rail-slot": railSlot,
}: {
    children: ReactNode;
    tabs: CodeGroupTab[];
    defaultTab: string;
    activateOnFocus?: boolean;
    copyText?: string;
    copyTexts?: Record<string, string>;
    title?: string;
    value?: string;
    type?: "input" | "output";
    "data-rail-slot"?: "response" | "request";
}): ReactElement => {
    const [activeTab, setActiveTab] = useState(defaultTab);
    const [domCopyText, setDomCopyText] = useState("");
    const contentRef = useRef<HTMLDivElement>(null);

    const staticCopyText =
        copyText ||
        copyTexts?.[activeTab] ||
        extractActiveTabText(children, activeTab);

    // Read the rendered <pre> text from the active tab when static extraction is empty
    useEffect(() => {
        if (staticCopyText) {
            setDomCopyText("");
            return;
        }

        // Base UI leaves the outgoing panel mounted and inert during a tab change
        const activePre = contentRef.current?.querySelector<HTMLElement>(
            '[role="tabpanel"]:not([inert]):not([hidden]) pre',
        );
        setDomCopyText(activePre?.textContent ?? "");
    }, [activeTab, staticCopyText]);

    const resolvedCopyText = staticCopyText || domCopyText;

    const resolvedSlot =
        railSlot ?? (type === "output" ? "response" : undefined);

    return (
        <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            aria-label={title}
            className="text-xs leading-6 gap-1 flex"
            data-rail-slot={resolvedSlot}
        >
            <figure
                data-code-type={type}
                className={cn(
                    "code-group p-0.5 flex flex-col not-prose relative rounded-lg border border-gray-950/10 dark:border-white/10 min-w-0 my-0 bg-[#f2f2f2] codeblock-light dark:bg-[#131313] dark:codeblock-dark text-gray-950 dark:text-gray-50 w-full",
                    type === "input" &&
                        "**:data-[slot='code-group-codeblock-content']:bg-[#fafafa] dark:**:data-[slot='code-group-codeblock-content']:bg-[#181818]",
                )}
                data-slot="code-group-container"
            >
                <div
                    className="flex items-center justify-between gap-2 relative pr-2.5"
                    data-slot="code-group-tabs"
                >
                    <ScrollArea
                        data-slot="code-group-tabs-scrollarea"
                        className="min-w-0 flex-1 w-0 rounded-tl-lg"
                    >
                        <div
                            className="min-w-fit relative z-10"
                            data-slot="code-group-tabs-content"
                        >
                            <TabsList
                                variant="line"
                                aria-label={title}
                                activateOnFocus={activateOnFocus}
                            >
                                {tabs.map((tab) => (
                                    <TabsTrigger
                                        key={tab.id}
                                        value={tab.id}
                                        className="group flex items-center relative gap-1.5 my-1 mb-1.5 outline-0 whitespace-nowrap font-medium ml-0! first:ml-2.5! focus-visible:outline-hidden text-primary dark:text-primary-light opacity-100! cursor-pointer"
                                    >
                                        <span className="peer/title text-xs flex items-center gap-1.5 px-1.5 rounded-lg z-10 group-focus-visible:outline-1 group-focus-visible:outline-primary dark:group-focus-visible:outline-primary-light">
                                            {tab.label}
                                        </span>
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </div>

                        <ScrollBar orientation="horizontal" />
                    </ScrollArea>

                    {resolvedCopyText ? (
                        <div className="flex items-center justify-end shrink-0 gap-1.5 relative z-10">
                            <CopyButton
                                key={activeTab}
                                json={resolvedCopyText}
                            />
                        </div>
                    ) : null}
                </div>

                <div
                    ref={contentRef}
                    data-slot="code-group-content"
                    className="flex flex-1 overflow-hidden"
                >
                    {children}
                </div>
            </figure>
        </Tabs>
    );
};

const extractActiveTabText = (node: ReactNode, activeTab: string): string => {
    let matched: ReactNode = null;

    Children.forEach(node, (child) => {
        if (
            isValidElement<{ tabId?: string }>(child) &&
            child.props.tabId === activeTab
        ) {
            matched = child;
        }
    });

    return extractTextContent(matched ?? node);
};

const extractTextContent = (node: ReactNode): string => {
    if (typeof node === "string" || typeof node === "number") {
        return String(node);
    }
    if (Array.isArray(node)) {
        return node.map(extractTextContent).join("");
    }
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return extractTextContent(node.props.children);
    }
    return "";
};
