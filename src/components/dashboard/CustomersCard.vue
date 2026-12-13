<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ChartCard from './ChartCard.vue';
import { formatRatio, share } from '@/utils/dashboard';
import type { Customers } from '@/types/report';

// US4: how many customers come back. Counted by billing email on the server; only counts reach
// the admin, never who the customers are (FR-023). Three numbers read better as tiles than a chart.

const props = defineProps<{
    customers: Customers;
}>();

const { t, n } = useI18n();

const returningShare = computed(() => share(props.customers.orders_from_returning, props.customers.orders_with_email));

const tiles = computed(() => [
    { key: 'customers', label: t('Customers'), value: n(props.customers.customers) },
    { key: 'returning', label: t('Returning customers'), value: n(props.customers.returning_customers) },
    { key: 'share', label: t('Orders from returning customers'), value: formatRatio(returningShare.value) }
]);
</script>

<template>
    <ChartCard
        :title="t('Customers')"
        :description="t('Counted by billing email. A returning customer had paid before.')"
        :empty="customers.orders_with_email === 0 && customers.anonymous_orders === 0"
        :empty-text="t('No paid orders in this range')"
        data-test="customers"
    >
        <dl class="grid grid-cols-3 gap-4">
            <div v-for="tile in tiles" :key="tile.key" class="flex flex-col gap-1" :data-tile="tile.key">
                <dt class="text-sm text-muted-foreground">{{ tile.label }}</dt>
                <dd class="text-2xl font-semibold tabular-nums">{{ tile.value }}</dd>
            </div>
        </dl>
        <p v-if="customers.anonymous_orders > 0" class="mt-4 text-xs text-muted-foreground" data-test="anonymous-note">
            {{ t('{count} orders had no email and aren\'t counted here.', { count: n(customers.anonymous_orders) }) }}
        </p>
    </ChartCard>
</template>
