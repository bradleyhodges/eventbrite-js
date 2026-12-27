import { cn } from "cn";
import type { ReactElement } from "react";
import { slugify } from "@/lib/slugify";
import type { HTTPMethod } from "../http-method";
import type { Children } from "../mdx";
import { ReferenceHeaderSignatures } from "./signatures";

export interface ReferenceHeaderProps extends Children {
    title: string;
    method?: HTTPMethod;
    hideTitle?: boolean;
    path?: string;
    sdk?: string;
    origin: "api-reference" | "sdk-reference" | undefined;
}

/** The preceding Markdown heading owns the operation's link and table of contents entry. */
export const ReferenceHeader = ({
    children,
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
                "not-prose mb-7 scroll-mt-24",
                hideTitle && "-mt-12 [&>aside+*]:-mt-12",
            )}
            {...(hideTitle && { "data-hide-title": true })}
        >
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
                {hideTitle ? null : (
                    <h2 className="m-0 font-bold text-2xl text-fd-foreground leading-snug tracking-tight">
                        {title}
                    </h2>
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
