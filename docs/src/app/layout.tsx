import "@fontsource-variable/inter/index.css";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import type { ReactElement } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { appName, siteUrl } from "@/lib/shared";
import { cn } from "@/lib/utils";
import { DocsSearchDialog } from "./search-dialog";

import "./global.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
    metadataBase: siteUrl,
    title: { default: appName, template: `%s · ${appName}` },
    applicationName: appName,
};

const Layout = ({ children }: LayoutProps<"/">): ReactElement => (
    <html
        lang="en"
        className={cn("font-sans", inter.variable, geistMono.variable)}
        data-scroll-behavior="smooth"
        suppressHydrationWarning
    >
        <body className="flex min-h-screen flex-col">
            <RootProvider search={{ SearchDialog: DocsSearchDialog }}>
                <TooltipProvider>{children}</TooltipProvider>
            </RootProvider>
        </body>
    </html>
);

export default Layout;
