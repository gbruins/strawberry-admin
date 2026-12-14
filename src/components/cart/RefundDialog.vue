<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import Money from '@/components/Money.vue';
import MoneyInput from '@/components/MoneyInput.vue';
import RefundItemPicker from './RefundItemPicker.vue';
import type useRefund from '@/composables/useRefund';
import type { CreatedRefund, RefundKind } from '@/types/refund';

// Refunds a paid order (specs/008-admin-refunds): in full, by item, or by a custom amount. Every
// amount shown comes from the server's preview (constitution I); "Return pizzas to stock" only
// appears while the order's service is running and the refund includes pizzas.

const props = defineProps<{
    refund: ReturnType<typeof useRefund>;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ refunded: [refund: CreatedRefund] }>();
const { t } = useI18n();

const kind = ref<RefundKind>('full');
const selection = ref<Record<string, number>>({});
const customCents = ref<number>(0);
const reason = ref('');
const restock = ref(false);

const state = computed(() => props.refund.state.value);
const preview = computed(() => props.refund.preview.value);

const kinds: { key: RefundKind; label: string }[] = [
    { key: 'full', label: 'Full refund' },
    { key: 'items', label: 'Some items' },
    { key: 'custom', label: 'Custom amount' }
];

const selectedItems = computed(() => Object.entries(selection.value)
    .filter(([, qty]) => qty > 0)
    .map(([cart_item_id, qty]) => ({ cart_item_id, qty })));

const selectedPizza = computed(() => selectedItems.value.some(({ cart_item_id: id }) => state.value?.items.find((i) => i.cart_item_id === id)?.is_pizza));
const customAmount = computed(() => Number(customCents.value) || 0);

/** The request this tab would send, or null while it isn't complete. */
const request = computed(() => {
    if (kind.value === 'full') return { kind: 'full' as const };
    if (kind.value === 'items') return selectedItems.value.length ? { kind: 'items' as const, items: selectedItems.value } : null;
    const refundable = state.value?.refundable ?? 0;
    return customAmount.value > 0 && customAmount.value <= refundable ? { kind: 'custom' as const, amount: customAmount.value } : null;
});

// The restock option: only while the service runs, never for a custom amount, and only with pizzas
const showRestock = computed(() => !!state.value?.can_restock && (kind.value === 'full' || (kind.value === 'items' && selectedPizza.value)));

const canConfirm = computed(() => !!request.value
    && !!preview.value
    && !props.refund.isSubmitting.value
    && (kind.value !== 'custom' || reason.value.trim().length > 0));

watch(request, (body) => props.refund.requestPreview(body), { deep: true });

// A new opening starts clean, with a new request_id
watch(open, (isOpen) => {
    if (!isOpen) return;
    props.refund.reset();
    kind.value = 'full';
    selection.value = {};
    customCents.value = 0;
    reason.value = '';
    restock.value = false;
    props.refund.requestPreview({ kind: 'full' });
});

async function confirm() {
    if (!canConfirm.value || !request.value) return;

    const result = await props.refund.submit({
        ...request.value,
        reason: reason.value.trim() || undefined,
        restock: showRestock.value && restock.value
    });

    if (result) {
        open.value = false;
        emit('refunded', result);
    }
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent class="sm:max-w-lg" data-test="refund-dialog">
            <DialogHeader>
                <DialogTitle>{{ t('Refund order') }}</DialogTitle>
                <DialogDescription>
                    {{ t('Still refundable to the customer\'s card:') }}
                    <Money v-if="state" :cents="state.refundable" />
                </DialogDescription>
            </DialogHeader>

            <div role="tablist" class="inline-flex rounded-lg border p-0.5">
                <Button
                    v-for="option in kinds" :key="option.key" type="button" size="sm" role="tab"
                    :variant="kind === option.key ? 'default' : 'ghost'" :aria-selected="kind === option.key" :data-tab="option.key"
                    @click="kind = option.key"
                >
                    {{ t(option.label) }}
                </Button>
            </div>

            <div class="flex flex-col gap-4">
                <p v-if="kind === 'full'" class="text-sm text-muted-foreground">{{ t('Refunds everything still refundable, tax included.') }}</p>

                <RefundItemPicker v-if="kind === 'items' && state" v-model="selection" :items="state.items" />

                <div v-if="kind === 'custom'" class="grid gap-1.5">
                    <Label for="refund-amount">{{ t('Amount') }}</Label>
                    <MoneyInput id="refund-amount" v-model="customCents" data-test="custom-amount" />
                    <p v-if="state && customAmount > state.refundable" class="text-sm text-destructive" data-test="custom-too-much">
                        {{ t('That\'s more than can still be refunded.') }}
                    </p>
                </div>

                <div class="grid gap-1.5">
                    <Label for="refund-reason">{{ kind === 'custom' ? t('Reason (required)') : t('Reason (optional)') }}</Label>
                    <Textarea id="refund-reason" v-model="reason" rows="2" maxlength="500" data-test="reason" />
                </div>

                <div v-if="showRestock" class="flex items-center gap-2" data-test="restock">
                    <Checkbox id="refund-restock" v-model="restock" />
                    <Label for="refund-restock">{{ t('Return pizzas to stock for tonight\'s service') }}</Label>
                </div>

                <div v-if="preview" class="rounded-md bg-muted px-3 py-2 text-sm" data-test="refund-preview">
                    {{ t('Refund') }} <strong><Money :cents="preview.amount" /></strong>
                    ({{ t('includes') }} <Money :cents="preview.tax" /> {{ t('tax') }})
                </div>
                <p v-if="refund.previewError.value" class="text-sm text-destructive">{{ refund.previewError.value.message }}</p>
                <p v-if="refund.submitError.value" class="text-sm text-destructive" data-test="refund-error">{{ refund.submitError.value.message }}</p>
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" @click="open = false">{{ t('Cancel') }}</Button>
                <Button type="button" variant="destructive" :disabled="!canConfirm" data-test="confirm-refund" @click="confirm">
                    <template v-if="preview">{{ t('Refund') }} <Money :cents="preview.amount" /></template>
                    <template v-else>{{ t('Refund') }}</template>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
