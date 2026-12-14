<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MinusIcon, PlusIcon } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import Money from '@/components/Money.vue';
import type { RefundableItem } from '@/types/refund';

// Picks how many of each item to refund, never more than is still refundable
// (specs/008-admin-refunds, US2). The selection maps cart item id → quantity.

const props = defineProps<{
    items: RefundableItem[];
}>();

const selection = defineModel<Record<string, number>>({ required: true });
const { t } = useI18n();

function setQty(item: RefundableItem, qty: number) {
    const next = Math.max(0, Math.min(item.refundable_qty, qty));
    selection.value = { ...selection.value, [item.cart_item_id]: next };
}

const qtyOf = (item: RefundableItem) => selection.value[item.cart_item_id] ?? 0;
</script>

<template>
    <ul class="divide-y rounded-md border" data-test="refund-item-picker">
        <li
            v-for="item in props.items"
            :key="item.cart_item_id"
            class="flex items-center justify-between gap-3 px-3 py-2"
            :class="{ 'opacity-50': item.refundable_qty === 0 }"
            :data-item="item.cart_item_id"
        >
            <div class="min-w-0">
                <p class="truncate font-medium">{{ item.title }}</p>
                <p class="text-xs text-muted-foreground">
                    <Money :cents="item.unit_amount" /> ·
                    {{ item.refundable_qty === 0 ? t('Already refunded') : t('{n} refundable', { n: item.refundable_qty }) }}
                </p>
            </div>
            <div class="flex items-center gap-1">
                <Button
                    type="button" size="icon-sm" variant="outline" :aria-label="t('Fewer')" data-test="minus"
                    :disabled="qtyOf(item) === 0" @click="setQty(item, qtyOf(item) - 1)"
                >
                    <MinusIcon />
                </Button>
                <span class="w-6 text-center tabular-nums" data-test="qty">{{ qtyOf(item) }}</span>
                <Button
                    type="button" size="icon-sm" variant="outline" :aria-label="t('More')" data-test="plus"
                    :disabled="qtyOf(item) >= item.refundable_qty" @click="setQty(item, qtyOf(item) + 1)"
                >
                    <PlusIcon />
                </Button>
            </div>
        </li>
    </ul>
</template>
