import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { eventBriteApiBaseUrl } from "@/lib/shared";
import { ReferenceHeaderCopyButton } from "./copy-button";
import type { ReferenceHeaderProps } from "./index";
import { Path } from "./path";
import { SDK } from "./sdk";

export const ReferenceHeaderSignatures = ({
    method,
    path,
    sdk,
    origin,
}: Pick<ReferenceHeaderProps, "method" | "path" | "sdk" | "origin">) => {
    if ((!path && !sdk) || (path?.trim() === "" && sdk?.trim() === "")) {
        return null;
    }

    if (!origin) {
        if (path && !sdk) origin = "api-reference";
        else if (sdk && !path) origin = "sdk-reference";
        else return null;
    }

    return (
        <div
            className="mb-2 mt-4 flex w-full flex-col relative group/signatures"
            data-slot="reference-signatures-root"
        >
            <ReferenceHeaderCopyButton
                text={
                    path && origin === "api-reference"
                        ? `${eventBriteApiBaseUrl}${path}`
                        : sdk && origin === "sdk-reference"
                          ? sdk
                          : ""
                }
            >
                <div
                    className="flex m-0 flex-col bg-background-light dark:bg-background-dark border border-gray-950/10 dark:border-white/10 rounded-lg p-1 pr-13 w-full"
                    data-slot="reference-signatures-container"
                >
                    <div
                        className="flex items-center space-x-1.5 w-full justify-between"
                        data-slot="reference-signatures-content"
                    >
                        <ScrollArea className="min-w-0">
                            <div className="group relative flex-1 flex gap-2 min-w-max rounded-xl items-center cursor-pointer p-1.5 pr-0 overflow-hidden">
                                {path && origin === "api-reference" ? (
                                    <Path method={method} path={path} />
                                ) : null}

                                {sdk && origin === "sdk-reference" ? (
                                    <SDK sdk={sdk} />
                                ) : null}
                            </div>

                            <ScrollBar orientation="horizontal" />
                        </ScrollArea>
                    </div>
                </div>
            </ReferenceHeaderCopyButton>
        </div>
    );
};
