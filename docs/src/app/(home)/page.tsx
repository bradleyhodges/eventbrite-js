import type { Metadata } from "next";
import Link from "next/link";
import type { ReactElement } from "react";
import { MultiPackageManager } from "@/components/package-manager-install";
import { appName, docsImageRoute, packageName } from "@/lib/shared";

const TITLE = "TypeScript SDK for the Eventbrite API";
const DESCRIPTION =
    "Use Eventbrite.js to load events with their venues, stream attendee lists and manage ticketing from Node.js.";
const IMAGE = `${docsImageRoute}/image.png`;

export const metadata: Metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/" },
    openGraph: {
        type: "website",
        siteName: appName,
        url: "/",
        title: TITLE,
        description: DESCRIPTION,
        images: [IMAGE],
    },
    twitter: {
        card: "summary_large_image",
        title: TITLE,
        description: DESCRIPTION,
        images: [IMAGE],
    },
};

const FEATURES = [
    {
        title: "Typed results",
        description:
            "Check error before reading data, count and meta. TypeScript narrows the result for you.",
    },
    {
        title: "Auto-pagination",
        description:
            "Collect pages with iterate() or use stream() to process one record at a time.",
    },
    {
        title: "Automatic retries",
        description:
            "Safe reads retry transient failures with exponential backoff. Writes run once.",
    },
    {
        title: "Raw requests",
        description:
            "Call an account-specific endpoint with eventbrite.request() using the same credentials.",
    },
];

const HomePage = (): ReactElement => {
    return (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-14 md:py-28">
            <p className="mb-4 font-semibold text-fd-muted-foreground text-sm uppercase tracking-widest">
                {appName}
            </p>

            <h1 className="mb-5 font-semibold text-4xl text-fd-foreground tracking-tight md:text-5xl">
                Build event tools in TypeScript{" "}
                <span className="font-normal text-fd-muted-foreground">
                    with the Eventbrite API
                </span>
            </h1>

            <p className="mb-10 max-w-2xl text-fd-muted-foreground text-lg leading-relaxed">
                {DESCRIPTION}
            </p>

            <div className="mb-12 flex flex-wrap gap-3">
                <Link
                    href="/docs/getting-started"
                    className="inline-flex h-10 items-center rounded-lg bg-fd-primary px-5 font-semibold text-[14px] text-fd-primary-foreground transition-opacity hover:opacity-90"
                >
                    Get started
                </Link>

                <Link
                    href="/docs/sdk-reference"
                    className="inline-flex h-10 items-center rounded-lg border border-fd-border px-5 font-medium text-[14px] text-fd-foreground transition-colors hover:bg-fd-muted"
                >
                    SDK Reference
                </Link>

                <Link
                    href="/docs/api-reference"
                    className="inline-flex h-10 items-center rounded-lg border border-fd-border px-5 font-medium text-[14px] text-fd-foreground transition-colors hover:bg-fd-muted"
                >
                    API Reference
                </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                {FEATURES.map(({ title, description }) => (
                    <div
                        key={title}
                        className="rounded-lg border border-fd-border p-5 transition-colors hover:bg-fd-muted/40"
                    >
                        <h2 className="mb-1.5 font-semibold text-[14px] text-fd-foreground">
                            {title}
                        </h2>

                        <p className="text-[14px] text-fd-muted-foreground leading-relaxed">
                            {description}
                        </p>
                    </div>
                ))}
            </div>

            <div className="mt-12 border-fd-border border-t pt-10">
                <h2 className="mb-4 font-semibold text-[13px] text-fd-muted-foreground uppercase tracking-widest">
                    Quick install
                </h2>

                <MultiPackageManager packageName={packageName} />
            </div>
        </div>
    );
};

export default HomePage;
