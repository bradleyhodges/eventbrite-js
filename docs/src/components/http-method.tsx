import { cn } from "cn";
import type { ReactElement } from "react";

const STYLES: Styles = {
    default: {
        _default: {
            base: "ring-1 ring-inset",
            active: "",
        },
        GET: {
            base: "bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-950/30 dark:text-emerald-400 dark:ring-emerald-800/60",
            active: "",
        },
        POST: {
            base: "bg-blue-50 text-blue-700 ring-blue-200/80 dark:bg-blue-950/30 dark:text-blue-400 dark:ring-blue-800/60",
            active: "",
        },
        PATCH: {
            base: "bg-amber-50 text-amber-700 ring-amber-200/80 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-800/60",
            active: "",
        },
        PUT: {
            base: "bg-violet-50 text-violet-700 ring-violet-200/80 dark:bg-violet-950/30 dark:text-violet-400 dark:ring-violet-800/60",
            active: "",
        },
        DELETE: {
            base: "bg-red-50 text-red-700 ring-red-200/80 dark:bg-red-950/30 dark:text-red-400 dark:ring-red-800/60",
            active: "",
        },
    },
    filled: {
        _default: { base: "font-sans", active: "text-white" },
        GET: {
            base: "bg-green-400/20 dark:bg-green-400/20 text-green-700 dark:text-green-400",
            active: "bg-[#2AB673]",
        },
        POST: {
            base: "bg-blue-400/20 dark:bg-blue-400/20 text-blue-700 dark:text-blue-400",
            active: "bg-[#3064E3]",
        },
        PATCH: {
            base: "bg-orange-400/20 dark:bg-orange-400/20 text-orange-700 dark:text-orange-400",
            active: "bg-[#DA622B]",
        },
        PUT: {
            base: "bg-purple-400/20 dark:bg-purple-400/20 text-purple-700 dark:text-purple-400",
            active: "bg-[#9657E8]",
        },
        DELETE: {
            base: "bg-red-400/20 dark:bg-red-400/20 text-red-700 dark:text-red-400",
            active: "bg-[#CB3A32]",
        },
    },
};

export const HTTPMethodBadge = ({
    method,
    size = "default",
    variant = "filled",
    active = false,
    fixedWidth = false,
    className,
}: {
    method: HTTPMethod;
    size?: "default" | "sm";
    variant?: "default" | "filled";
    active?: boolean;
    fixedWidth?: boolean;
    className?: string;
}): ReactElement => {
    const normalized = method.toUpperCase();

    const styles = STYLES[variant][method as HTTPMethod];

    return (
        <span
            data-method={normalized}
            data-slot="method-badge"
            className={cn(
                "group/method-badge flex items-center shrink-0",
                size === "sm" ? "h-lh" : "h-6.5",
            )}
            data-active={active}
        >
            <span
                data-slot="method-badge-content"
                className={cn(
                    "flex items-center",
                    !fixedWidth
                        ? "w-auto"
                        : size === "sm"
                          ? "w-10.25"
                          : "w-13.25",
                )}
            >
                <span
                    data-slot="method-badge-pill"
                    className={cn(
                        "inline-flex shrink-0 items-center font-bold",
                        size === "sm"
                            ? "px-1 py-0.5 rounded-md text-[0.55rem] leading-tight"
                            : "h-6.5 px-2 rounded-md text-sm font-mono tracking-wide leading-none",
                        STYLES[variant]._default.base,
                        styles.base,
                        active && styles.active,
                        className,
                    )}
                >
                    {normalized}
                </span>
            </span>
        </span>
    );
};

export type HTTPMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type Variant = "default" | "filled";

type Style = {
    base: string;
    active: string;
};

type Styles = Record<
    Variant,
    {
        _default: Style;
        GET: Style;
        POST: Style;
        PATCH: Style;
        PUT: Style;
        DELETE: Style;
    }
>;
