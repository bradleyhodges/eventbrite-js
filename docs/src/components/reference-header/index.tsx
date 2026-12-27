import { cn } from "cn";
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { Heading } from "fumadocs-ui/components/heading";
import {
    Children,
    cloneElement,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from "react";
import { slugify } from "@/lib/slugify";
import { type HTTPMethod, HTTPMethodBadge } from "../http-method";
import type { Children as ChildrenType } from "../mdx";
import { ReferenceHeaderSignatures } from "./signatures";

export interface ReferenceHeaderProps extends ChildrenType {
    id?: string;
    title: string;
    method?: HTTPMethod;
    hideTitle?: boolean;
    path?: string;
    sdk?: string;
    origin?: "api-reference" | "sdk-reference";
}

/** Keep the title slug as an alias for links made before the operation headings were merged. */
export const ReferenceHeader = ({
    children,
    id,
    method,
    path,
    sdk,
    title,
    hideTitle = false,
    origin,
}: ReferenceHeaderProps): ReactElement => {
    const hasPath = path && path.trim() !== "";
    const hasSdk = sdk && sdk.trim() !== "";

    // Replace inline code with a span with the class inline-code
    const replaceCodeElements = (node: ReactNode): ReactNode => {
        return Children.map(node, (child) => {
            if (!isValidElement(child)) return child;

            const props = child.props as {
                children?: ReactNode;
                "data-language"?: string;
                className?: string;
            };

            // Match Fumadocs' default pre/CodeBlock wrapper or raw <pre>
            if (child.type === "code" || child.type === CodeBlock) {
                return (
                    <code
                        {...props}
                        className={cn(
                            "bg-[#fafafa] dark:bg-[#181818] px-2 py-0.5 rounded-md border border-fd-border",
                            props.className,
                        )}
                    >
                        {props.children}
                    </code>
                );
            }

            // Recursively transform nested elements (e.g., <Tab> inside <Tabs>)
            if (props.children) {
                return cloneElement(
                    child as ReactElement<{ children?: ReactNode }>,
                    {
                        children: replaceCodeElements(props.children),
                    },
                );
            }

            return child;
        });
    };

    return (
        <section
            id={hideTitle ? undefined : slugify(title)}
            className={cn(
                "not-prose mb-7 xl:mb-12 scroll-mt-24 max-xl:scroll-mt-28 relative",
                hideTitle && "-mt-12 [&>aside+*]:-mt-12",
            )}
            {...(hideTitle && { "data-hide-title": true })}
            data-slot="reference-header-root"
            data-title-hidden={hideTitle}
        >
            {!hideTitle && (
                <div
                    className="absolute -top-12 xl:-top-22 -left-14 w-screen h-px bg-fd-border pointer-events-none"
                    aria-hidden={true}
                    data-slot="reference-header-divider"
                />
            )}

            <div
                className="mb-3 flex flex-wrap items-center gap-2.5 relative"
                data-slot="reference-header-title"
            >
                {hideTitle ? null : (
                    <Heading
                        as="h2"
                        id={id}
                        className={cn(
                            "m-0 pt-0! font-bold text-2xl xl:text-[1.7rem] xl:leading-[1.18] text-fd-foreground leading-snug tracking-tight max-xl:scroll-mt-28! [&>a]:text-inherit! group/heading flex scroll-m-28 flex-row items-center gap-1",
                        )}
                    >
                        {title}
                    </Heading>
                )}
            </div>

            {hasPath || hasSdk ? (
                <ReferenceHeaderSignatures
                    method={method}
                    path={hasPath ? path : undefined}
                    sdk={hasSdk ? sdk : undefined}
                    origin={origin}
                />
            ) : null}

            {children ? (
                <div
                    className="m-0 max-w-150 text-[15px] text-fd-muted-foreground leading-[1.75]"
                    data-slot="reference-header-content"
                >
                    {replaceCodeElements(children)}
                </div>
            ) : null}
        </section>
    );
};

/** Keep the small verb beside the first line when an API outline label wraps. */
export const ApiTocTitle = ({
    method,
    children,
}: {
    method: HTTPMethod;
    children: ReactNode;
}): ReactElement => (
    <span className="flex items-start gap-2">
        <HTTPMethodBadge method={method} size="sm" fixedWidth={true} />

        <span>{children}</span>
    </span>
);

const _ReplaceInlineCode = ({
    children,
}: {
    children: ReactNode;
}): ReactElement => <span className="inline-code">{children}</span>;
