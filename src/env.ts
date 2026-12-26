import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod/v4";

export interface EventbriteKeys {
    readonly EVENTBRITE_API_KEY: string;
    readonly EVENTBRITE_CLIENT_SECRET?: string;
    readonly EVENTBRITE_PRIVATE_TOKEN?: string;
    readonly NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?: string;
}

/**
 * Read Eventbrite configuration when a client needs environment defaults.
 *
 * The API key identifies the app. Owner requests use the private token, and only
 * server-side code exchange needs the client secret.
 *
 * @returns The validated app key and any configured optional credentials.
 *
 * @throws {TypeError} If the API key is absent or a supplied value fails
 *     validation.
 */
export const keys = (): EventbriteKeys =>
    createEnv({
        emptyStringAsUndefined: true,
        server: {
            EVENTBRITE_API_KEY: z.string().trim().min(1),
            EVENTBRITE_CLIENT_SECRET: z.string().trim().min(1).optional(),
            EVENTBRITE_PRIVATE_TOKEN: z.string().trim().min(1).optional(),
        },
        client: {
            NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN: z
                .string()
                .trim()
                .min(1)
                .optional(),
        },
        // Report field names only so configuration errors cannot expose secrets
        onValidationError: (issues) => {
            const names = issues.map((issue) => issue.path?.join("."));
            throw new TypeError(
                `Invalid Eventbrite configuration for ${names.join(", ")}.`,
            );
        },
        runtimeEnv: {
            EVENTBRITE_API_KEY: process.env.EVENTBRITE_API_KEY,
            EVENTBRITE_CLIENT_SECRET: process.env.EVENTBRITE_CLIENT_SECRET,
            EVENTBRITE_PRIVATE_TOKEN: process.env.EVENTBRITE_PRIVATE_TOKEN,
            NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN:
                process.env.NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN,
        },
    });
