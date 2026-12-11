<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EChart from '@/components/charts/EChart.vue';
import ChartCard from './ChartCard.vue';
import { afterOpenOption, hourOfDayOption } from '@/utils/dashboardCharts';
import type { Timing } from '@/types/report';

// US4: when orders arrive. Minutes after opening shows the rush; hour of day (in the shop's
// zone, bucketed by the server) helps plan open times.

const props = defineProps<{
    timing: Timing;
}>();

const { t } = useI18n();

const afterOpen = computed(() => afterOpenOption(props.timing.after_open, { seriesName: t('Paid orders'), axisName: t('Minutes after opening') }));
const byHour = computed(() => hourOfDayOption(props.timing.hour_of_day, { seriesName: t('Paid orders'), axisName: t('Hour of day') }));

const hasAfterOpen = computed(() => props.timing.after_open.some((b) => b.orders > 0));
const hasHours = computed(() => props.timing.hour_of_day.some((h) => h.orders > 0));
</script>

<template>
    <ChartCard
        :title="t('When orders arrive')"
        :description="t('Paid orders, by minutes after a service opened and by hour of day.')"
        :empty="!hasHours"
        :empty-text="t('No paid orders in this range')"
        data-test="timing"
    >
        <div class="grid gap-6 lg:grid-cols-2">
            <EChart v-if="hasAfterOpen" :option="afterOpen" :label="t('Paid orders by minutes after opening')" height="240px" />
            <p v-else class="py-10 text-center text-sm text-muted-foreground" data-test="after-open-empty">{{ t('No orders linked to a service in this range') }}</p>
            <EChart :option="byHour" :label="t('Paid orders by hour of day')" height="240px" />
        </div>
    </ChartCard>
</template>
