<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EChart from '@/components/charts/EChart.vue';
import ChartCard from './ChartCard.vue';
import { sellThroughOption, sellThroughRows } from '@/utils/dashboardCharts';
import type { ServiceRow } from '@/types/report';

// US2: did each night sell out, and how fast? Pizzas sold against pizzas offered.

const props = defineProps<{
    services: ServiceRow[];
    timezone: string;
}>();

const { t } = useI18n();

const option = computed(() => sellThroughOption(props.services, {
    timezone: props.timezone,
    labels: { sold: t('Pizzas sold'), offered: t('Pizzas offered'), soldOutIn: t('Sold out in'), inProgress: t('In progress') }
}));

const hasNights = computed(() => sellThroughRows(props.services).length > 0);
</script>

<template>
    <ChartCard
        :title="t('Sell-through per service')"
        :description="t('Pizzas sold out of pizzas offered. Labels show how long sold-out nights took.')"
        :empty="!hasNights"
        :empty-text="t('No pizzas were offered in this range')"
        data-test="sell-through"
    >
        <EChart :option="option" :label="t('Sell-through per service')" />
    </ChartCard>
</template>
