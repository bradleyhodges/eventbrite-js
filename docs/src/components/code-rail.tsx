"use client";

import {
    Children,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from "react";
import { CodeGroup, type CodeGroupTab } from "./code-group";
import { CodeRailContext } from "./code-group/context";
import { Pre } from "./code-group/pre";
import { CodeGroupTabContent } from "./code-group/tab-content";
import { ExampleResponse } from "./example-response";

interface RailChildProps {
    title?: string;
    "data-language"?: string;
    "data-rail-slot"?: string;
    children?: ReactNode;
}

function extractMdxCodeText(node: ReactNode): string {
    if (typeof node === "string" || typeof node === "number") {
        return String(node);
    }
    if (Array.isArray(node)) {
        return node.map(extractMdxCodeText).join("");
    }
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return extractMdxCodeText(node.props.children);
    }
    return "";
}

export function CodeRail({ children }: { children: ReactNode }) {
    const requestChildren: ReactElement<RailChildProps>[] = [];
    const responseChildren: ReactNode[] = [];

    Children.forEach(children, (child) => {
        if (!isValidElement<RailChildProps>(child)) return;

        const isResponse =
            child.props["data-rail-slot"] === "response" ||
            child.type === ExampleResponse;

        if (isResponse) {
            responseChildren.push(child);
        } else {
            requestChildren.push(child);
        }
    });

    const tabEntries = requestChildren.map((child, idx) => {
        const label =
            child.props.title ||
            child.props["data-language"]?.toUpperCase() ||
            `Tab ${idx + 1}`;
        const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`;
        const copyText = extractMdxCodeText(child);

        const content = (
            <Pre
                key={`${
                    // biome-ignore lint/suspicious/noArrayIndexKey: There is no other unique key available
                    idx
                }-${child.props.title}`}
                className="my-0! bg-transparent! p-0!"
            >
                {isValidElement<{ children?: ReactNode }>(child.props.children)
                    ? child.props.children.props.children
                    : child.props.children}
            </Pre>
        );

        return {
            tab: { id, label } satisfies CodeGroupTab,
            content,
            copyText,
        };
    });

    const tabs = tabEntries.map((entry) => entry.tab);
    const copyTexts = Object.fromEntries(
        tabEntries.map((entry) => [entry.tab.id, entry.copyText]),
    );

    return (
        <CodeRailContext.Provider value={true}>
            <aside className="sticky top-20 flex flex-col gap-4 self-start">
                {tabs.length > 0 && (
                    <CodeGroup
                        copyTexts={copyTexts}
                        defaultTab={tabs[0].id}
                        tabs={tabs}
                        title="Request"
                        type="input"
                    >
                        {tabEntries.map(({ tab, content }) => (
                            <CodeGroupTabContent
                                key={tab.id}
                                tabId={tab.id}
                                label={tab.label}
                            >
                                {content}
                            </CodeGroupTabContent>
                        ))}
                    </CodeGroup>
                )}

                {responseChildren}
            </aside>
        </CodeRailContext.Provider>
    );
}
