import { isValidElement, type ReactNode } from "react";

export const extractComponentText = (node: ReactNode): string => {
    if (typeof node === "string" || typeof node === "number") {
        return String(node);
    }
    if (Array.isArray(node)) {
        return node.map(extractComponentText).join("");
    }
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return extractComponentText(node.props.children);
    }
    return "";
};
