<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ReceiptIcon } from '@lucide/vue';
import SectionCard from '@/components/SectionCard.vue';
import Money from '@/components/Money.vue';
import Format8601 from '@/components/Format8601.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import RefundDialog from './RefundDialog.vue';
import useRefund from '@/composables/useRefund';
import useToast from '@/composables/useToast';
import type { CreatedRefund, Refund } from '@/types/refund';

// A paid order's refunds (specs/008-admin-refunds, US5): what was paid, refunded and is still
// refundable, each refund with who, when, what and whether pizzas went back to stock, and the
// way in to refund more.

const props = defineProps<{
    cartId: string;
}>();

const emit = defineEmits<{ refunded: [refund: CreatedRefund] }>();
const { t } = useI18n();
const { successToast } = useToast();
const refund = useRefund(() => props.cartId);
const dialogOpen = ref(false);

watch(() => props.cartId, () => refund.load(), { immediate: true });

const state = computed(() => refund.state.value);

const kindLabels: Record<Refund['kind'], string> = {
    full: 'Full refund',
    items: 'Items',
    custom: 'Custom amount',
    stripe: 'Made in Stripe'
};

function onRefunded(created: CreatedRefund) {
    successToast({ title: t('Refund made') });
    emit('refunded', created);
}
</script>

<template>
    <SectionCard v-if="state" :title="t('Refunds')" :icon="ReceiptIcon" data-test="refunds-section">
        <div class="flex flex-col gap-6">
            <div class="flex flex-wrap items-end justify-between gap-4">
                <dl class="grid grid-cols-3 gap-6">
                    <div><dt class="text-sm text-muted-foreground">{{ t('Paid') }}</dt><dd class="font-semibold" data-test="paid-total"><Money :cents="state.paid_total" /></dd></div>
                    <div><dt class="text-sm text-muted-foreground">{{ t('Refunded') }}</dt><dd class="font-semibold" data-test="refunded-total"><Money :cents="state.refunded_total" /></dd></div>
                    <div><dt class="text-sm text-muted-foreground">{{ t('Still refundable') }}</dt><dd class="font-semibold" data-test="refundable"><Money :cents="state.refundable" /></dd></div>
                </dl>
                <Button type="button" variant="outline" :disabled="state.refundable <= 0" data-test="open-refund" @click="dialogOpen = true">
                    {{ t('Refund…') }}
                </Button>
            </div>

            <p v-if="!state.refunds.length" class="text-sm text-muted-foreground" data-test="no-refunds">{{ t('No refunds yet.') }}</p>

            <ul v-else class="divide-y" data-test="refund-list">
                <li v-for="r in state.refunds" :key="r.id" class="flex flex-col gap-1 py-3" data-test="refund-row" :data-kind="r.kind">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="font-semibold"><Money :cents="r.amount" /></span>
                        <span class="text-xs text-muted-foreground">({{ t('includes') }} <Money :cents="r.tax" /> {{ t('tax') }})</span>
                        <Badge variant="secondary">{{ t(kindLabels[r.kind]) }}</Badge>
                        <Badge v-if="r.status !== 'succeeded'" :variant="r.status === 'pending' ? 'secondary' : 'destructive'" data-test="refund-status">{{ t(r.status) }}</Badge>
                        <Badge v-if="r.restocked" variant="outline">{{ t('Returned to stock') }}</Badge>
                    </div>
                    <p class="text-sm text-muted-foreground">
                        <Format8601 :date="r.created_at" />
                        <template v-if="r.created_by_email"> · {{ r.created_by_email }}</template>
                        <template v-if="r.email_status === 'failed'"> · {{ t('Email to customer failed') }}</template>
                    </p>
                    <p v-if="r.items.length" class="text-sm">{{ r.items.map((i) => `${i.qty} × ${i.title}`).join(', ') }}</p>
                    <p v-if="r.reason" class="text-sm italic">{{ r.reason }}</p>
                </li>
            </ul>
        </div>

        <RefundDialog v-model:open="dialogOpen" :refund="refund" @refunded="onRefunded" />
    </SectionCard>
</template>
