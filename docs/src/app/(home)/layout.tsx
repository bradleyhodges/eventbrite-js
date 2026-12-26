import { HomeLayout } from "fumadocs-ui/layouts/home";
import type { ReactElement } from "react";
import { baseOptions } from "@/lib/layout.shared";

const Layout = ({ children }: LayoutProps<"/">): ReactElement => (
    <HomeLayout {...baseOptions()}>{children}</HomeLayout>
);

export default Layout;
