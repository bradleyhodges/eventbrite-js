import { cn } from "cn";
import type React from "react";

const METHOD_REGEX = /^([a-zA-Z_$][\w$]*)\s*\((.*)\)$/;

export const SDK = ({ sdk }: { sdk: string }) => {
    const segments = sdk
        ?.split(".")
        .map((part) => part.trim())
        .filter(Boolean);

    const parts = segments?.flatMap((part, index) => [
        ...(index > 0 || sdk.trim().startsWith(".") ? ["."] : []),
        part,
    ]);

    const sdkSegments = parts?.map((part, index) => {
        if (part === "eventbrite")
            return (
                <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: Dots are not unique
                    key={index}
                    className="text-sm font-medium min-w-max text-gray-800 dark:text-white"
                >
                    {part}
                </span>
            );

        const methodMatch = part.match(METHOD_REGEX);
        if (methodMatch) {
            const [, method, content] = methodMatch;

            return (
                <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: Dots are not unique
                    key={index}
                    className="text-sm font-medium min-w-max"
                >
                    <span
                        style={
                            {
                                color: "rgb(111, 66, 193)",
                                "--shiki-dark": "#FFC799",
                            } as React.CSSProperties
                        }
                    >
                        {method}
                    </span>

                    <span
                        style={
                            {
                                color: "rgb(0 62 133)",
                                "--shiki-dark": "#4d92df",
                            } as React.CSSProperties
                        }
                    >
                        ({content})
                    </span>
                </span>
            );
        }

        return (
            <span
                // biome-ignore lint/suspicious/noArrayIndexKey: Dots are not unique
                key={index}
                className={cn(
                    "text-sm font-medium min-w-max",
                    part === "." && "text-gray-400 dark:text-gray-500",
                )}
                style={
                    part !== "."
                        ? ({
                              color: "#005cc5",
                              "--shiki-dark": "#79b8ff",
                          } as React.CSSProperties)
                        : undefined
                }
            >
                {part}
            </span>
        );
    });

    return (
        <code className="min-w-0 max-w-full text-[12.5px] leading-none flex items-center flex-1 gap-0 font-mono pr-1.5">
            {sdkSegments}
        </code>
    );
};
