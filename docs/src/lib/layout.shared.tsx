import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { appName, repositoryUrl } from "./shared";

export const baseOptions = (): BaseLayoutProps => ({
    nav: { title: appName },
    githubUrl: repositoryUrl,
});
