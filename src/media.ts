import type { BaseApi } from "./baseApi";
import { EventbriteError, isRecord } from "./errors";
import { path } from "./request";
import type { RequestOptions, Resource, TransportOptions } from "./types";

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
    aspectRatio?: string;
    edgeColor?: string;
    edgeColorSet?: boolean;
    cropMask?: {
        topLeft: { x: number; y: number };
        width: number;
        height: number;
    };
}

/**
 * Temporary credentials for one multipart transfer. Keep the token private and
 * preserve the exact spelling and case of all `uploadData` keys.
 */
export interface UploadInstructions {
    uploadUrl: string;
    uploadMethod: string;
    uploadData: Record<string, string>;
    uploadToken: string;
    fileParameterName: string;
}

export interface CropMask {
    top_left: { x: number; y: number };
    width: number;
    height: number;
}

export interface UploadOptions {
    signal?: AbortSignal;
    filename?: string;
    cropMask?: CropMask;
}

export interface MediaApi {
    /**
     * Fetch an uploaded image at the requested dimensions.
     *
     * @param id - The media ID, such as an event's `logoId`.
     * @param options - Use `query.width` and `query.height` to request a resized
     *     image.
     *
     * @returns The image URL and any available original dimensions and crop
     *     details.
     */
    get: (
        id: string,
        options?: RequestOptions<{ width?: number; height?: number }>,
    ) => Promise<Image>;
    /**
     * Request temporary multipart form fields for a manual transfer.
     *
     * @param type - The intended use of the image, such as `image-event-logo`.
     * @param options - Expansions and request controls.
     *
     * @returns The destination, signed fields, file field name and completion
     *     token.
     *
     * @remarks Prefer `upload` for an end-to-end transfer. When handling the file
     *     separately, keep the API bearer token out of the multipart request.
     */
    prepareUpload: (
        type: ImageType,
        options?: RequestOptions,
    ) => Promise<UploadInstructions>;
    /**
     * Register an image after a confirmed file transfer.
     *
     * @param uploadToken - The token from the grant used to transfer this file.
     * @param cropMask - Optional crop rectangle in the source image.
     * @param options - Expansions and request controls.
     *
     * @returns The image record with an ID suitable for an event or content
     *     module.
     */
    completeUpload: (
        uploadToken: string,
        cropMask?: CropMask,
        options?: RequestOptions,
    ) => Promise<Image>;
    /**
     * Obtain a grant, transfer the file and register the uploaded image.
     *
     * @param type - The intended use of the image, such as `image-event-logo`.
     * @param file - The image bytes to send to the signed destination.
     * @param options - A filename, crop rectangle and cancellation signal for the
     *     workflow.
     *
     * @returns The registered image once all three requests have succeeded.
     *
     * @throws {EventbriteError} If the grant, destination, file transfer or
     *     registration fails.
     *
     * @example
     * const image = await client.media.upload("image-event-logo", file, {
     *     filename: "logo.png",
     * });
     * await client.events.update(eventId, { logo_id: image.id });
     */
    upload: (
        type: ImageType,
        file: Blob,
        options?: UploadOptions,
    ) => Promise<Image>;
}

/**
 * Separate authenticated media requests from the signed file transfer.
 *
 * @param api - The account's authenticated resource client.
 * @param config - Trusted Fetch implementation and timeout for the transfer.
 *
 * @returns Image lookup, manual upload steps and a complete upload workflow.
 */
export const media = (api: BaseApi, config: TransportOptions): MediaApi => {
    // Use a separate request without the resource client's default bearer header
    const fetchFile = config.fetch ?? globalThis.fetch;
    const timeoutMs = config.timeoutMs ?? 15_000;

    /**
     * Obtain a grant for the selected image purpose.
     *
     * @param type - The intended use of the image, such as `image-event-logo`.
     * @param options - Expansions and request controls.
     *
     * @returns The signed form details required before sending bytes.
     */
    const prepareUpload = (
        type: ImageType,
        options?: RequestOptions,
    ): Promise<UploadInstructions> =>
        api.get("/media/upload/", {
            ...options,
            query: { ...options?.query, type },
        });

    /**
     * Associate the transferred image with the authenticated account.
     *
     * @param uploadToken - The token from the grant used to transfer this file.
     * @param cropMask - Optional crop rectangle in the source image.
     * @param options - Expansions and request controls.
     *
     * @returns The resulting media resource.
     */
    const completeUpload = (
        uploadToken: string,
        cropMask?: CropMask,
        options?: RequestOptions,
    ): Promise<Image> =>
        api.post(
            "/media/upload/",
            { upload_token: uploadToken, crop_mask: cropMask },
            options,
        );

    /**
     * Transfer the file once without forwarding account headers or following
     * redirects.
     *
     * @param type - The intended use of the image, such as `image-event-logo`.
     * @param file - The image bytes to send to the signed destination.
     * @param options - Filename, crop settings and a signal shared by all stages.
     *
     * @returns The image after Eventbrite registers the transfer.
     *
     * @throws {EventbriteError} If the grant, destination, file transfer or
     *     registration fails.
     */
    const upload = async (
        type: ImageType,
        file: Blob,
        options: UploadOptions = {},
    ): Promise<Image> => {
        // Require a usable POST grant before constructing the multipart request
        const { signal } = options;
        const grant = await prepareUpload(type, { signal });
        if (
            !URL.canParse(grant.uploadUrl) ||
            grant.uploadMethod !== "POST" ||
            !grant.fileParameterName ||
            !grant.uploadToken ||
            !isRecord(grant.uploadData)
        )
            throw new EventbriteError("INVALID_UPLOAD_GRANT");

        // Confine file bytes and signed fields to Eventbrite's upload origin
        const target = new URL(grant.uploadUrl);
        if (
            target.origin !== "https://www.eventbrite.com" ||
            target.username ||
            target.password
        )
            throw new EventbriteError("INVALID_UPLOAD_DESTINATION");

        // Signed form keys are case sensitive and the file must be the last field
        const form = new FormData();
        for (const [key, value] of Object.entries(grant.uploadData))
            form.append(key, value);
        form.append(grant.fileParameterName, file, options.filename ?? "image");

        // Bound the transfer independently of the grant and registration requests
        const timeout = AbortSignal.timeout(timeoutMs);
        const response = await fetchFile(target.href, {
            body: form,
            method: "POST",
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            redirect: "error",
            credentials: "omit",
        }).catch(() => {
            // Preserve caller cancellation and discard network errors containing signed data
            signal?.throwIfAborted();
            throw new EventbriteError(
                timeout.aborted ? "TIMEOUT" : "UPLOAD_FAILED",
            );
        });

        // Release the unused response body even when the transfer failed
        await response.body?.cancel();
        if (!response.ok)
            throw new EventbriteError("UPLOAD_FAILED", {
                status: response.status,
            });

        // Associate the original grant with the final image only after a successful upload
        return completeUpload(grant.uploadToken, options.cropMask, { signal });
    };

    return {
        get: (
            id: string,
            options?: RequestOptions<{ width?: number; height?: number }>,
        ): Promise<Image> => api.get(path`/media/${id}/`, options),
        prepareUpload,
        completeUpload,
        upload,
    };
};
