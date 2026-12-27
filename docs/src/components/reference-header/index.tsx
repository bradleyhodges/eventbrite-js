import { cn } from "cn";
import { Heading } from "fumadocs-ui/components/heading";
import type { ReactElement, ReactNode } from "react";
import { slugify } from "@/lib/slugify";
import { type HTTPMethod, HTTPMethodBadge } from "../http-method";
import type { Children } from "../mdx";
import { ReferenceHeaderSignatures } from "./signatures";

export interface ReferenceHeaderProps extends Children {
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
    return (
        <section
            id={hideTitle ? undefined : slugify(title)}
            className={cn(
                "not-prose mb-7 scroll-mt-24 max-xl:scroll-mt-28",
                hideTitle && "-mt-12 [&>aside+*]:-mt-12",
            )}
            {...(hideTitle && { "data-hide-title": true })}
        >
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
                {hideTitle ? null : (
                    <Heading
                        as="h2"
                        id={id}
                        className="m-0 pt-0! font-bold text-2xl text-fd-foreground leading-snug tracking-tight max-xl:scroll-mt-28! [&>a]:text-inherit!"
                    >
                        {title}
                    </Heading>
                )}
            </div>

            {(path ?? sdk) ? (
                <ReferenceHeaderSignatures
                    method={method}
                    path={path}
                    sdk={sdk}
                    origin={origin}
                />
            ) : null}

            {children ? (
                <div className="m-0 max-w-150 text-[15px] text-fd-muted-foreground leading-[1.75]">
                    {children}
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
        <HTTPMethodBadge method={method} size="sm" />

        <span>{children}</span>
    </span>
);
