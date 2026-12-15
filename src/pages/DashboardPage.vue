<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ChartColumnIcon } from '@lucide/vue';
import PageTitle from '@/components/layouts/PageTitle.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import DashboardRangePicker from '@/components/dashboard/DashboardRangePicker.vue';
import KpiCard from '@/components/dashboard/KpiCard.vue';
import ServiceRevenueChart from '@/components/dashboard/ServiceRevenueChart.vue';
import SellThroughChart from '@/components/dashboard/SellThroughChart.vue';
import TopProductsChart from '@/components/dashboard/TopProductsChart.vue';
import CheckoutFunnelChart from '@/components/dashboard/CheckoutFunnelChart.vue';
import CustomersCard from '@/components/dashboard/CustomersCard.vue';
import OrderTimingCharts from '@/components/dashboard/OrderTimingCharts.vue';
import RecentOrdersTable from '@/components/dashboard/RecentOrdersTable.vue';
import useDashboardReport from '@/composables/useDashboardReport';
import useMoney from '@/composables/useMoney';
import { delta, formatRatio, pointsDelta } from '@/utils/dashboard';

// The admin home page: how the shop is doing (specs/007-admin-dashboard). Every figure comes
// from GET /reports/dashboard; each section below owns its own empty state.

const { t, n } = useI18n();
const money = useMoney();
const router = useRouter();
const { range, report, isLoading, error, retry } = useDashboardReport();

// US5: a service bar opens that night's paid orders on the Carts page
function openService(serviceId: string) {
    router.push({ name: 'carts', query: { service_id: serviceId } });
}

// US1: the five headline figures, each against the previous period ("All time" has none)
const kpiCards = computed(() => {
    if (!report.value) return [];

    const { current, previous } = report.value.kpis;

    return [
        { key: 'revenue', label: t('Revenue'), value: money(current.revenue), delta: delta(current.revenue, previous?.revenue), hint: current.refunds ? t('Pre-tax, after {refunds} refunded · sales tax {tax}', { refunds: money(current.refunds), tax: money(current.sales_tax) }) : t('Pre-tax · sales tax {tax}', { tax: money(current.sales_tax) }) },
        { key: 'orders', label: t('Paid orders'), value: n(current.orders), delta: delta(current.orders, previous?.orders), hint: current.fully_refunded_orders ? t('{n} fully refunded', { n: n(current.fully_refunded_orders) }) : undefined },
        { key: 'aov', label: t('Average order'), value: current.average_order_value == null ? '—' : money(current.average_order_value), delta: delta(current.average_order_value, previous?.average_order_value) },
        { key: 'pizzas', label: t('Pizzas sold'), value: n(current.pizzas_sold), delta: delta(current.pizzas_sold, previous?.pizzas_sold) },
        { key: 'sell-through', label: t('Sell-through'), value: formatRatio(current.sell_through), delta: pointsDelta(current.sell_through, previous?.sell_through), points: true, hint: t('{sold} of {offered} pizzas', { sold: n(current.pizzas_sold), offered: n(current.pizzas_offered) }) },
        // Refunds card and refund rate (owner request after spec 008); they wrap onto their own row
        { key: 'refunds', label: t('Refunds'), value: money(current.refunds), delta: delta(current.refunds, previous?.refunds), hint: t('{count} refund | {count} refunds', { count: n(current.refund_count) }, current.refund_count) },
        { key: 'refund-rate', label: t('Refund rate'), value: formatRatio(current.refund_rate), delta: pointsDelta(current.refund_rate, previous?.refund_rate), points: true, hint: t('{share} of revenue refunded', { share: formatRatio(current.revenue_refunded_share) }) }
    ];
});

// No orders and no services in this range: one friendly message instead of empty charts
const isEmpty = computed(() => !!report.value && report.value.kpis.current.orders === 0 && report.value.services.length === 0);
</script>

<template>
    <PageTitle>{{ t('Dashboard') }}</PageTitle>

    <div class="flex flex-col gap-6" data-test="dashboard">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <DashboardRangePicker v-model="range" />
            <span v-if="isLoading && report" class="text-sm text-muted-foreground" role="status">{{ t('Updating…') }}</span>
        </div>

        <!-- First load: placeholders shaped like the page -->
        <div v-if="!report && !error" class="flex flex-col gap-6" data-test="loading" role="status" :aria-label="t('Loading reports')">
            <div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <Skeleton v-for="n in 5" :key="n" class="h-24 rounded-xl" />
            </div>
            <Skeleton v-for="n in 3" :key="n" class="h-72 rounded-xl" />
        </div>

        <Card v-else-if="error && !report" data-test="error">
            <CardContent class="flex flex-col items-start gap-3">
                <p class="font-medium">{{ t('The reports could not be loaded.') }}</p>
                <Button type="button" variant="outline" data-test="retry" @click="retry()">{{ t('Try again') }}</Button>
            </CardContent>
        </Card>

        <Card v-else-if="isEmpty" data-test="empty">
            <CardContent class="flex flex-col items-center gap-2 py-10 text-center">
                <ChartColumnIcon class="size-8 text-muted-foreground" aria-hidden="true" />
                <p class="font-medium">{{ t('No sales in this range yet') }}</p>
                <p class="text-sm text-muted-foreground">{{ t('Reports appear after your first paid order.') }}</p>
            </CardContent>
        </Card>

        <template v-else-if="report">
            <section data-test="section-kpis" :aria-label="t('Headline figures')" class="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <KpiCard
                    v-for="card in kpiCards"
                    :key="card.key"
                    :label="card.label"
                    :value="card.value"
                    :delta="card.delta"
                    :hint="card.hint"
                    :points="card.points"
                    :data-kpi="card.key"
                />
            </section>

            <section data-test="section-service-revenue">
                <ServiceRevenueChart :services="report.services" :timezone="report.timezone" @select-service="openService" />
            </section>
            <div class="grid gap-6 xl:grid-cols-2">
                <section data-test="section-sell-through">
                    <SellThroughChart :services="report.services" :timezone="report.timezone" />
                </section>

                <section data-test="section-top-products">
                    <TopProductsChart :products="report.top_products" />
                </section>
            </div>
            <div class="grid gap-6 xl:grid-cols-2">
                <section data-test="section-funnel">
                    <CheckoutFunnelChart :funnel="report.funnel" :timezone="report.timezone" />
                </section>

                <section data-test="section-customers">
                    <CustomersCard :customers="report.customers" />
                </section>
            </div>

            <section data-test="section-timing">
                <OrderTimingCharts :timing="report.timing" />
            </section>
            <section data-test="section-recent-orders">
                <RecentOrdersTable :orders="report.recent_orders" :timezone="report.timezone" />
            </section>
        </template>
    </div>
</template>
