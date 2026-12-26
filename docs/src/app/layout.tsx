import "@fontsource-variable/inter/index.css";
import "./global.css";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { appName, siteUrl } from "@/lib/shared";
import { DocsSearchDialog } from "./search-dialog";

export const metadata: Metadata = {
    metadataBase: siteUrl,
    title: { default: appName, template: `%s · ${appName}` },
    applicationName: appName,
};

const Layout = ({ children }: LayoutProps<"/">): ReactElement => (
    <html
        lang="en"
        className="font-sans"
        data-scroll-behavior="smooth"
        suppressHydrationWarning
    >
        <body className="flex min-h-screen flex-col">
            <RootProvider search={{ SearchDialog: DocsSearchDialog }}>
                {children}
            </RootProvider>
        </body>
    </html>
);

export default Layout;
