import { cn } from "cn";
import type { ReactElement } from "react";
import { type HTTPMethod, HTTPMethodBadge } from "../http-method";

export const Path = ({
    method,
    path,
}: {
    method: HTTPMethod | undefined;
    path: string;
}): ReactElement => {
    // Keep the version prefix together and style /: as a single separator
    const parts = path
        .trim()
        .replace(/\/$/, "")
        .split(/(?<=.)(\/:?)/);

    const pathSegments = parts.map((part: string, index: number) => {
        if (parts[index - 1] === "/:")
            return <PathParameter key={part} value={part} />;

        return (
            <span
                // biome-ignore lint/suspicious/noArrayIndexKey: Slashes are not unique in a URL
                key={index}
                className={cn(
                    part === "/" || part === "/:"
                        ? "text-gray-400"
                        : "font-medium text-gray-800 dark:text-white min-w-max",
                )}
            >
                {part}
            </span>
        );
    });

    return (
        <>
            {method ? <HTTPMethodBadge method={method} /> : null}

            <code className="min-w-0 max-w-full text-sm flex items-center flex-1 gap-0.5 font-mono pr-1.5">
                {pathSegments}
            </code>
        </>
    );
};

/** Highlight just the replaceable value without inserting whitespace into the URL. */
export const PathParameter = ({ value }: { value: string }): ReactElement => (
    <span
        data-slot="path-parameter"
        className="rounded bg-blue-100 px-1 py-0.5 font-medium text-blue-700 dark:bg-blue-400/20 dark:text-blue-300"
    >
        {value}
    </span>
);
