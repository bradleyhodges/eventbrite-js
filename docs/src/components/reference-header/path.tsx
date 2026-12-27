import { cn } from "cn";
import { type HTTPMethod, HTTPMethodBadge } from "../http-method";

export const Path = ({
    method,
    path,
}: {
    method: HTTPMethod | undefined;
    path: string;
}) => {
    // Keep the version prefix together and style /: as a single separator
    const parts = path
        .trim()
        .replace(/\/$/, "")
        .split(/(?<=.)(\/:?)/);

    const pathSegments = parts.map((part, index) => (
        <span
            // biome-ignore lint/suspicious/noArrayIndexKey: Slashes are not unique in a URL
            key={index}
            className={cn(
                part === "/" || part === "/:"
                    ? "text-sm text-gray-400"
                    : "text-sm font-medium text-gray-800 dark:text-white min-w-max",
            )}
        >
            {part}
        </span>
    ));

    return (
        <>
            {method ? <HTTPMethodBadge method={method} /> : null}

            <code className="min-w-0 max-w-full text-[12.5px] leading-none flex items-center flex-1 gap-0.5 font-mono pr-1.5">
                {pathSegments}
            </code>
        </>
    );
};
