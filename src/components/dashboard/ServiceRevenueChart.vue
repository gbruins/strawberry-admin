<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EChart from '@/components/charts/EChart.vue';
import ChartCard from './ChartCard.vue';
import useMoney from '@/composables/useMoney';
import { serviceRevenueOption } from '@/utils/dashboardCharts';
import type { ServiceRow } from '@/types/report';

// US1: pre-tax revenue per service night. Selecting a night opens its paid orders (US5).

const props = defineProps<{
    services: ServiceRow[];
    timezone: string;
}>();

const emit = defineEmits<{
    'select-service': [serviceId: string];
}>();

const { t } = useI18n();
const money = useMoney();

const option = computed(() => serviceRevenueOption(props.services, {
    timezone: props.timezone,
    money,
    labels: { revenue: t('Revenue'), orders: t('Paid orders'), inProgress: t('In progress'), upcoming: t('Upcoming') }
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onClick(params: any) {
    const serviceId = params?.data?.serviceId;

    if (serviceId) {
        emit('select-service', serviceId);
    }
}
</script>

<template>
    <ChartCard
        :title="t('Revenue per service')"
        :description="t('Pre-tax. Select a night to see its orders.')"
        :empty="!services.length"
        :empty-text="t('No services in this range')"
        data-test="service-revenue"
    >
        <EChart :option="option" :label="t('Revenue per service')" @click="onClick" />
    </ChartCard>
</template>
