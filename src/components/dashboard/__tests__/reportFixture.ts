import type { DashboardReport, KpiSet } from '@/types/report'

// A complete, all-zero report in the contract's shape; tests override only what they check
const AFTER_OPEN = ['0-5', '5-10', '10-15', '15-20', '20-25', '25-30', '30-35', '35-40', '40-45', '45-50', '50-55', '55-60', '60-90', '90-120', '120+']

export function kpis(overrides: Partial<KpiSet> = {}): KpiSet {
    return { revenue: 0, gross_revenue: 0, sales_tax: 0, refunds: 0, refund_count: 0, fully_refunded_orders: 0, refunded_orders: 0, refund_rate: null, revenue_refunded_share: null, orders: 0, average_order_value: null, pizzas_sold: 0, pizzas_offered: 0, sell_through: null, ...overrides }
}

export function makeReport(overrides: Partial<DashboardReport> = {}): DashboardReport {
    return {
        range: { key: '30d', from: '2026-11-12T08:00:00.000Z', to: '2026-12-12T08:00:00.000Z', previous: { from: '2026-10-13T07:00:00.000Z', to: '2026-11-12T08:00:00.000Z' } },
        timezone: 'America/Los_Angeles',
        generated_at: '2026-12-11T18:00:00.000Z',
        kpis: { current: kpis(), previous: kpis() },
        services: [],
        top_products: [],
        funnel: { tracking_since: '2026-08-01T07:00:00.000Z', counted_from: '2026-11-12T08:00:00.000Z', partial: false, with_items: 0, started_checkout: 0, paid: 0 },
        customers: { customers: 0, returning_customers: 0, orders_with_email: 0, orders_from_returning: 0, anonymous_orders: 0 },
        timing: { after_open: AFTER_OPEN.map((bucket) => ({ bucket, orders: 0 })), hour_of_day: Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0 })) },
        recent_orders: [],
        ...overrides
    }
}
