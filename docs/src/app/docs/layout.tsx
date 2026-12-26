import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactElement } from "react";
import { baseOptions } from "@/lib/layout.shared";
import { source } from "@/lib/source";

const Layout = ({ children }: LayoutProps<"/docs">): ReactElement => (
    <DocsLayout tree={source.getPageTree()} {...baseOptions()}>
        {children}
    </DocsLayout>
);

export default Layout;
