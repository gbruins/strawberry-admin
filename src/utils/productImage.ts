// Product picture rules (selloutPizza/specs/006-product-images FR-004). The server checks the file's
// contents and has the final say. These checks just catch the obvious mistakes before uploading.
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** The i18n key of what's wrong with `file`, or null when it may be uploaded. */
export function imageFileError(file: File): string | null {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        return 'Use a JPEG, PNG or WebP picture';
    }

    if (file.size > MAX_IMAGE_BYTES) {
        return 'Pictures can be up to 10 MB';
    }

    return null;
}

const SERVER_CODE_MESSAGES: Record<string, string> = {
    image_missing: 'Choose a picture to upload',
    image_too_large: 'Pictures can be up to 10 MB',
    image_unsupported_type: 'Use a JPEG, PNG or WebP picture'
};

/** The i18n key for a failed upload, from the server's error `code` when it sent one. */
export function imageUploadErrorMessage(error: unknown): string {
    const code = (error as { response?: { data?: { data?: { code?: string } } } })?.response?.data?.data?.code;

    return (code && SERVER_CODE_MESSAGES[code]) || 'The picture could not be uploaded. Try again.';
}
