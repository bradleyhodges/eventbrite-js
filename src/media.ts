import { EventbriteError, isRecord } from "./errors";
import type { Controls } from "./expansions";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { JSONRequest, Resource, SdkConfig } from "./types";

const UPLOAD_PATH = "/media/upload/";
const EVENTBRITE_BUCKET =
    "https://s3.amazonaws.com/eventbrite-uploader-incoming-prod/";

export type ImageType =
    | "image-event-logo"
    | "image-event-logo-preserve-quality"
    | "image-event-view-from-seat"
    | "image-organizer-logo"
    | "image-user-photo"
    | "image-structured-content";

export interface Image extends Resource {
    url: string;
    original?: { url: string; width: number; height: number };
    aspect_ratio?: string;
    focal_point?: Record<string, unknown> | null;
    image_sizes?: { small?: string; medium?: string; large?: string };
    edge_color?: string | null;
    edge_color_set?: boolean;
    crop_mask?: CropMask | null;
}

export interface CropMask {
    top_left: { x: number; y: number };
    width: number;
    height: number;
}

/**
 * Temporary credentials for one multipart transfer. Keep the token private
 * and preserve the exact spelling and case of the signed upload_data keys.
 */
export interface UploadInstructions {
    upload_url: string;
    upload_method: "POST";
    upload_data: Record<string, string>;
    upload_token: string;
    file_parameter_name: string;
}

export interface GetMediaOptions extends Controls {
    media: string;
    width?: number;
    height?: number;
}

export interface PrepareUploadOptions extends Controls {
    type: ImageType;
}

export interface CompleteUploadOptions extends Controls {
    upload_token: string;
    crop_mask?: CropMask;
}

export interface UploadOptions extends PrepareUploadOptions {
    file: Blob;
    /** Defaults to the File's name, or "image" for a plain Blob. */
    filename?: string;
    crop_mask?: CropMask;
}

export interface MediaApi {
    /**
     * Look up an image by its media ID.
     *
     * @param options - Media ID and optional thumbnail dimensions.
     *
     * @returns The image URL and available metadata, or a service error.
     */
    get(options: GetMediaOptions): Promise<EventbriteResult<Image>>;

    /**
     * Obtain signed form fields for a manual upload. Verify the destination
     * and send only these fields and the file, without the API bearer token.
     *
     * @param options - Intended use of the image and request controls.
     *
     * @returns A single-use grant or a service error.
     */
    prepareUpload(
        options: PrepareUploadOptions,
    ): Promise<EventbriteResult<UploadInstructions>>;

    /**
     * Register a successfully transferred image with Eventbrite.
     *
     * @param options - Single-use upload token and optional crop rectangle.
     *
     * @returns The registered image or a service error.
     */
    completeUpload(
        options: CompleteUploadOptions,
    ): Promise<EventbriteResult<Image>>;

    /**
     * Obtain a grant, transfer the file once, then register it with Eventbrite.
     *
     * @param options - The image, its use and optional crop. The timeout applies
     *     separately to each request. Cancellation applies to all three.
     *
     * @returns The registered image or a failure from the first unsuccessful step.
     *
     * @example
     * const { data, error } = await client.media.upload({
     *     type: "image-event-logo",
     *     file,
     *     filename: "logo.png",
     * });
     * if (!error) await client.events.update({ event, input: { logo_id: data.id } });
     */
    upload(options: UploadOptions): Promise<EventbriteResult<Image>>;
}

/**
 * Share authenticated requests between manual and composed media operations.
 * Only the outer service call converts a failure to a result.
 *
 * @param request - The client's authenticated request function.
 * @param config - Trusted Fetch implementation and default transfer timeout.
 *
 * @returns Image lookup and upload methods scoped to this account.
 */
export const media = (request: JSONRequest, config: SdkConfig): MediaApi => {
    // Keep signed transfers isolated from the API client's default headers
    const fetchFile = config.fetch ?? globalThis.fetch;
    const defaultTimeout = config.timeoutMs ?? 15_000;

    /** Check the entire grant before exposing signed fields or sending a file. */
    const prepare = async ({
        type,
        headers,
        signal,
        timeoutMs,
    }: PrepareUploadOptions): Promise<UploadInstructions> => {
        if (!nonEmpty(type)) throw new TypeError("An image type is required.");

        const grant = await request("GET", UPLOAD_PATH, {
            params: { type },
            headers,
            signal,
            timeoutMs,
        });
        if (!isGrant(grant)) throw new EventbriteError("INVALID_UPLOAD_GRANT");
        return grant;
    };

    /** Submit only the grant token and optional crop to the registration endpoint. */
    const complete = async ({
        upload_token,
        crop_mask,
        headers,
        signal,
        timeoutMs,
    }: CompleteUploadOptions): Promise<Image> => {
        if (!nonEmpty(upload_token))
            throw new TypeError("An upload token is required.");

        const response = await request("POST", UPLOAD_PATH, {
            body: { upload_token, crop_mask },
            headers,
            signal,
            timeoutMs,
        });
        return readImage(response);
    };

    return {
        get: (options: GetMediaOptions) =>
            toResult(async () => {
                const { media, width, height, headers, signal, timeoutMs } =
                    options;
                const response = await request("GET", path`/media/${media}/`, {
                    params: { width, height },
                    headers,
                    signal,
                    timeoutMs,
                });
                return readImage(response);
            }),
        prepareUpload: (options: PrepareUploadOptions) =>
            toResult(() => prepare(options)),
        completeUpload: (options: CompleteUploadOptions) =>
            toResult(() => complete(options)),
        upload: (options: UploadOptions) =>
            toResult(async () => {
                // Avoid requesting a single-use grant for an unusable file
                const {
                    file,
                    filename,
                    crop_mask,
                    headers,
                    signal,
                    timeoutMs,
                } = options;
                if (!(file instanceof Blob))
                    throw new TypeError("An image Blob is required.");

                // Register only after a confirmed transfer, never replaying earlier steps
                const grant = await prepare(options);
                await transfer(
                    fetchFile,
                    grant,
                    { file, filename, signal },
                    timeoutMs ?? defaultTimeout,
                );
                return complete({
                    upload_token: grant.upload_token,
                    crop_mask,
                    headers,
                    signal,
                    timeoutMs,
                });
            }),
    };
};

/** Accept both the media resource and a registration envelope containing it. */
const readImage = (response: unknown): Image => {
    const image =
        isRecord(response) && "image" in response ? response.image : response;
    if (!isImage(image)) throw new EventbriteError("INVALID_RESPONSE");
    return image;
};

const isImage = (value: unknown): value is Image =>
    isRecord(value) && nonEmpty(value.id) && nonEmpty(value.url);

/** Reject malformed grants and prevent a second form field masquerading as the file. */
const isGrant = (grant: unknown): grant is UploadInstructions =>
    isRecord(grant) &&
    grant.upload_method === "POST" &&
    nonEmpty(grant.upload_url) &&
    URL.canParse(grant.upload_url) &&
    nonEmpty(grant.upload_token) &&
    nonEmpty(grant.file_parameter_name) &&
    isRecord(grant.upload_data) &&
    !Object.hasOwn(grant.upload_data, grant.file_parameter_name) &&
    Object.values(grant.upload_data).every(
        (value: unknown) => typeof value === "string",
    );

const nonEmpty = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length > 0;

/**
 * Send one signed multipart request without account credentials or redirects.
 * Discard the response body and avoid reflecting signed data in errors.
 *
 * @param fetchFile - Fetch implementation without API headers.
 * @param grant - Validated multipart upload instructions.
 * @param options - File, optional filename override and caller signal.
 * @param timeoutMs - Time allowed for this transfer in milliseconds.
 *
 * @throws {EventbriteError} If the destination is untrusted or the transfer fails.
 */
const transfer = async (
    fetchFile: typeof globalThis.fetch,
    grant: UploadInstructions,
    {
        file,
        filename,
        signal,
    }: Pick<UploadOptions, "file" | "filename" | "signal">,
    timeoutMs: number,
): Promise<void> => {
    // The documented S3 destination is one bucket on a shared host
    const target = new URL(grant.upload_url);
    if (
        target.protocol !== "https:" ||
        target.username ||
        target.password ||
        (target.origin !== "https://www.eventbrite.com" &&
            target.href !== EVENTBRITE_BUCKET)
    )
        throw new EventbriteError("INVALID_UPLOAD_DESTINATION");

    // Preserve case-sensitive signed form keys and append the binary part last
    const form = new FormData();
    for (const [key, value] of Object.entries(grant.upload_data))
        form.append(key, value);
    form.append(
        grant.file_parameter_name,
        file,
        filename ?? (file instanceof File ? file.name : "image"),
    );

    // Honour cancellation between the grant and the transfer as well as during Fetch
    const deadline = new AbortController();
    const combined = signal
        ? AbortSignal.any([signal, deadline.signal])
        : deadline.signal;
    const timer = setTimeout(() => deadline.abort(), timeoutMs);
    let response: Response;
    try {
        combined.throwIfAborted();
        response = await fetchFile(target.href, {
            body: form,
            method: "POST",
            signal: combined,
            redirect: "error",
            credentials: "omit",
        });
        await response.body?.cancel();
        combined.throwIfAborted();
    } catch {
        if (signal?.aborted) throw new EventbriteError("ABORTED");
        throw new EventbriteError(
            deadline.signal.aborted ? "TIMEOUT" : "UPLOAD_FAILED",
            { attempts: 1 },
        );
    } finally {
        clearTimeout(timer);
    }

    if (!response.ok)
        throw new EventbriteError("UPLOAD_FAILED", {
            status: response.status,
            attempts: 1,
        });
};
