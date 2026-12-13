<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { Button } from '@/components/ui/button';
import { DASHBOARD_RANGES, type DashboardRangeKey } from '@/types/report';

// The dashboard's date range: fixed options, whole days in the shop's time zone (FR-007)

const model = defineModel<DashboardRangeKey>({ required: true });
const { t } = useI18n();

const labels: Record<DashboardRangeKey, string> = {
    '30d': 'Last 30 days',
    '90d': 'Last 90 days',
    'all': 'All time'
};
</script>

<template>
    <div role="group" :aria-label="t('Date range')" class="inline-flex rounded-lg border bg-card p-0.5" data-test="range-picker">
        <Button
            v-for="key in DASHBOARD_RANGES"
            :key="key"
            type="button"
            size="sm"
            :variant="model === key ? 'default' : 'ghost'"
            :aria-pressed="model === key"
            :data-range="key"
            @click="model = key"
        >
            {{ t(labels[key]) }}
        </Button>
    </div>
</template>
