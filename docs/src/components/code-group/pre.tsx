import { Pre as BasePre } from "fumadocs-ui/components/codeblock";
import { useIsInsideCodeRail } from "./context";

export const Pre = ({
    children,
    title,
    ...props
}: React.ComponentProps<typeof BasePre> & { title?: string }) => {
    const isInsideCodeRail = useIsInsideCodeRail();

    if (isInsideCodeRail) {
        return <BasePre {...props}>{children}</BasePre>;
    }

    return <BasePre>{children}</BasePre>;
};
