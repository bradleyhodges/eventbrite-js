import type { ReactElement } from "react";
import {
    type JsonHighlightToken,
    tokenizeJsonForHighlight,
} from "@/lib/json-highlight";
import { CodeGroup } from "./code-group/index";
import { CodeGroupTabContent } from "./code-group/tab-content";

const jsonTokenClassName: Record<JsonHighlightToken["kind"], string> = {
    boolean: "text-violet-600! dark:text-violet-300!",
    key: "text-sky-700! dark:text-sky-300!",
    null: "text-rose-600! dark:text-rose-300!",
    number: "text-amber-700! dark:text-amber-300!",
    plain: "",
    punctuation: "text-fd-muted-foreground/80!",
    string: "text-emerald-700! dark:text-emerald-300!",
};

/** Highlight the exact synthetic response for this call, including explicit nulls. */
export const ExampleResponse = ({
    json,
    title = "Response",
    "data-rail-slot": railSlot = "response",
}: {
    json: string;
    title?: string;
    "data-rail-slot"?: "response";
}): ReactElement => {
    const tokens = tokenizeJsonForHighlight(json);
    let tokenOffset = 0;

    return (
        <CodeGroup
            copyText={json}
            data-rail-slot={railSlot}
            defaultTab="output"
            tabs={[{ id: "output", label: title }]}
            title={title}
            type="output"
        >
            <CodeGroupTabContent tabId="output" label={title}>
                <pre>
                    <code>
                        {tokens.map((token) => {
                            const key = `${tokenOffset}:${token.text}`;
                            tokenOffset += token.text.length;

                            return (
                                <span
                                    className={jsonTokenClassName[token.kind]}
                                    key={key}
                                >
                                    {token.text}
                                </span>
                            );
                        })}
                    </code>
                </pre>
            </CodeGroupTabContent>
        </CodeGroup>
    );
};
