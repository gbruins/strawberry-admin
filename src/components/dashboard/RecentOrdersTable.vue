<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Format8601 from '@/components/Format8601.vue';
import Money from '@/components/Money.vue';
import ChartCard from './ChartCard.vue';
import type { RecentOrder } from '@/types/report';

// US5: the latest paid orders, each opening its cart page. No customer details (FR-023).

defineProps<{
    orders: RecentOrder[];
    timezone: string;
}>();

const { t } = useI18n();
</script>

<template>
    <ChartCard
        :title="t('Recent orders')"
        :empty="!orders.length"
        :empty-text="t('No paid orders yet')"
        data-test="recent-orders"
    >
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{{ t('Pickup code') }}</TableHead>
                    <TableHead>{{ t('Paid') }}</TableHead>
                    <TableHead class="text-right">{{ t('Items') }}</TableHead>
                    <TableHead class="text-right">{{ t('Total (pre-tax)') }}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                <TableRow v-for="order in orders" :key="order.id" data-test="recent-order">
                    <TableCell>
                        <RouterLink :to="{ name: 'cart', params: { id: order.id } }" class="font-medium underline-offset-4 hover:underline">
                            {{ order.pickup_code ?? '—' }}
                        </RouterLink>
                    </TableCell>
                    <TableCell><Format8601 :date="order.closed_at" :timezone="timezone" /></TableCell>
                    <TableCell class="text-right tabular-nums">{{ order.item_count }}</TableCell>
                    <TableCell class="text-right tabular-nums"><Money :cents="order.revenue" /></TableCell>
                </TableRow>
            </TableBody>
        </Table>
    </ChartCard>
</template>
