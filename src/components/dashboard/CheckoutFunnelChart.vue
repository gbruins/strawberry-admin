<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EChart from '@/components/charts/EChart.vue';
import Format8601 from '@/components/Format8601.vue';
import ChartCard from './ChartCard.vue';
import { funnelOption } from '@/utils/dashboardCharts';
import type { Funnel } from '@/types/report';

// US3: where checkout loses customers. Checkout attempts are only known from when recording
// began, so a range that starts earlier says when counting started instead of under-counting.

const props = defineProps<{
    funnel: Funnel;
    timezone: string;
}>();

const { t } = useI18n();

const option = computed(() => funnelOption(props.funnel, {
    labels: { withItems: t('Added items'), startedCheckout: t('Started checkout'), paid: t('Paid'), ofPrevious: t('of previous step') }
}));
</script>

<template>
    <ChartCard
        :title="t('Checkout funnel')"
        :empty="funnel.with_items === 0"
        :empty-text="t('No carts in this range')"
        data-test="funnel"
    >
        <template #description>
            <span v-if="funnel.partial" data-test="funnel-partial">
                {{ t('Counting since') }} <Format8601 :date="funnel.counted_from" :timezone="timezone" format="MMM d, yyyy" />.
                {{ t('Abandoned checkouts weren\'t recorded before then.') }}
            </span>
            <span v-else>{{ t('Carts created in this range.') }}</span>
        </template>

        <EChart :option="option" :label="t('Checkout funnel')" height="220px" />
    </ChartCard>
</template>
