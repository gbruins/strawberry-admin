import { ref, shallowRef } from 'vue';
import useApi from '@/composables/useApi';
import type { CreateRefund, CreatedRefund, OrderRefundState, RefundPreview, RefundRequest } from '@/types/refund';

const PREVIEW_DELAY_MS = 300;

/** The server's refund error, for showing in the dialog: `{ code, message }`. */
export interface RefundError {
    code: string | null;
    message: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRefundError(err: any): RefundError {
    const body = err?.response?.data;
    return { code: body?.data?.code ?? null, message: body?.message ?? err?.message ?? 'Something went wrong' };
}

/**
 * An order's refunds (specs/008-admin-refunds): its refund state, previews of a refund's exact
 * amount (always from the server, never worked out here), and making the refund. One
 * `request_id` per dialog opening, reused on retry, so a double click or a retried request
 * refunds once; `reset()` starts a new one.
 */
export default function useRefund(cartId: () => string | null | undefined) {
    const $read = useApi('cart.refunds.read');
    const $preview = useApi('cart.refunds.preview');
    const $create = useApi('cart.refunds.create');

    const state = shallowRef<OrderRefundState | null>(null);
    const preview = shallowRef<RefundPreview | null>(null);
    const previewError = ref<RefundError | null>(null);
    const submitError = ref<RefundError | null>(null);
    const isSubmitting = ref(false);
    let requestId = crypto.randomUUID();
    let latestPreview = 0;
    let previewTimer: ReturnType<typeof setTimeout> | null = null;

    async function load() {
        const id = cartId();

        if (!id) return;

        try {
            const body = await $read.run(id);
            state.value = body.data as OrderRefundState;
        }
        catch {
            // A cart that isn't paid has no refund state; the section simply doesn't show
            state.value = null;
        }
    }

    /** Debounced; a slower, older answer never replaces a newer one. */
    function requestPreview(body: Omit<RefundRequest, 'id'> | null) {
        if (previewTimer) clearTimeout(previewTimer);

        const id = cartId();

        if (!body || !id) {
            preview.value = null;
            previewError.value = null;
            return;
        }

        const mine = ++latestPreview;

        previewTimer = setTimeout(async () => {
            try {
                const res = await $preview.run({ ...body, id });

                if (mine === latestPreview) {
                    preview.value = res.data as RefundPreview;
                    previewError.value = null;
                }
            }
            catch (err) {
                if (mine === latestPreview) {
                    preview.value = null;
                    previewError.value = toRefundError(err);
                }
            }
        }, PREVIEW_DELAY_MS);
    }

    /** Makes the refund; resolves to it, or null with `submitError` set. Ignores clicks while one is in flight. */
    async function submit(body: Omit<CreateRefund, 'id' | 'request_id'>): Promise<CreatedRefund | null> {
        const id = cartId();

        if (!id || isSubmitting.value) return null;

        isSubmitting.value = true;
        submitError.value = null;

        try {
            const res = await $create.run({ ...body, id, request_id: requestId });
            await load();
            return res.data as CreatedRefund;
        }
        catch (err) {
            submitError.value = toRefundError(err);

            // The order changed under us (e.g. another refund): show its current state
            if (submitError.value.code === 'exceeds_refundable' || submitError.value.code === 'nothing_refundable') {
                await load();
            }

            return null;
        }
        finally {
            isSubmitting.value = false;
        }
    }

    /** A new dialog opening: forget the last preview and error, and use a new request_id. */
    function reset() {
        requestId = crypto.randomUUID();
        latestPreview++;
        if (previewTimer) clearTimeout(previewTimer);
        preview.value = null;
        previewError.value = null;
        submitError.value = null;
    }

    return {
        state,
        preview,
        previewError,
        submitError,
        isSubmitting,
        isLoading: $read.isLoading,
        load,
        requestPreview,
        submit,
        reset
    };
}
