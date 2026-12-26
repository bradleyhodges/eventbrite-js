import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactElement } from "react";
import EventbriteLogoColour from "@/app/assets/img/brand/eventbrite-logo@colour.svg";
import EventbriteLogoWhite from "@/app/assets/img/brand/eventbrite-logo@white.svg";
import { MultiPackageManager } from "@/components/package-manager-install";
import { appName, docsImageRoute, packageName } from "@/lib/shared";

const TITLE = "eventbrite-js - TypeScript SDK for the Eventbrite v3 API";
const DESCRIPTION =
    "eventbrite-js is a high-performance, isomorphic SDK for working with the Eventbrite v3 API in Node.js projects";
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

const EventbriteLogo = () => {
    return (
        <div className="h-10 md:h-12 w-auto inline-block align-middle">
            <Image
                src={EventbriteLogoWhite}
                alt=""
                unoptimized
                className="h-[inherit] w-auto hidden dark:block"
                aria-hidden={true}
            />
            <Image
                src={EventbriteLogoColour}
                alt=""
                className="h-[inherit] w-auto block dark:hidden"
                aria-hidden={true}
            />
            <span className="sr-only">Eventbrite</span>
        </div>
    );
};

const HomePage = (): ReactElement => {
    return (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-14 md:py-28">
            <p className="sr-only">{appName}</p>

            <h1 className="mb-5 font-semibold text-4xl text-fd-foreground tracking-tight md:text-5xl">
                Build event tools in Typescript{" "}
                <span className="font-normal text-fd-muted-foreground">
                    with the <EventbriteLogo /> API
                </span>
            </h1>

            <p className="mb-10 max-w-2xl text-fd-muted-foreground text-lg leading-relaxed">
                eventbrite-js is a high-performance, zero-dependency isomorphic
                SDK for working with the{" "}
                <Link
                    href="https://www.eventbrite.com/platform/new/api?utm_source=https://docs.eventbrite.oss.bhodges.me&utm_medium=referral&utm_campaign=eventbrite-js-docs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold hover:underline hover:text-[#f05537]"
                >
                    Eventbrite v3 API
                </Link>{" "}
                in Node.js projects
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
        </div>
    );
};

export default HomePage;
