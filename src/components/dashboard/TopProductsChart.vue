<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EChart from '@/components/charts/EChart.vue';
import ChartCard from './ChartCard.vue';
import useMoney from '@/composables/useMoney';
import { topProductsOption } from '@/utils/dashboardCharts';
import type { ProductRow } from '@/types/report';

// US2: the best sellers in the range, pizzas and other items told apart

const props = defineProps<{
    products: ProductRow[];
}>();

const { t } = useI18n();
const money = useMoney();

const option = computed(() => topProductsOption(props.products, {
    money,
    labels: { pizza: t('Pizza'), other: t('Other items'), sold: t('Sold'), revenue: t('Revenue') }
}));

// About 30px per product keeps ten names readable
const height = computed(() => `${Math.max(160, props.products.length * 30 + 60)}px`);
</script>

<template>
    <ChartCard
        :title="t('Top products')"
        :description="t('By quantity sold. Revenue is pre-tax.')"
        :empty="!products.length"
        :empty-text="t('No products sold in this range')"
        data-test="top-products"
    >
        <EChart :option="option" :label="t('Top products')" :height="height" />
    </ChartCard>
</template>
