// GET /reports/dashboard (selloutPizza/specs/007-admin-dashboard/contracts/dashboard-report.md).
// Money is integer cents (pre-tax unless named sales_tax); timestamps are UTC ISO strings;
// ratios are 0–1, or null when their denominator is 0.

export type DashboardRangeKey = '30d' | '90d' | 'all';

export const DASHBOARD_RANGES: DashboardRangeKey[] = ['30d', '90d', 'all'];

export interface KpiSet {
    /** Pre-tax, net of refunds made in the period (spec 008). */
    revenue: number;
    /** Net of the tax portion of refunds made in the period. */
    sales_tax: number;
    /** Refunded in the period, tax included (spec 008). */
    refunds: number;
    /** Orders whose last refund in the period left them fully refunded (spec 008). */
    fully_refunded_orders: number;
    /** Pre-tax revenue paid in the period, before refunds. */
    gross_revenue: number;
    /** Refunds made in the period (succeeded). */
    refund_count: number;
    /** Orders paid in the period that have had any refund. */
    refunded_orders: number;
    /** refunded_orders / orders, or null with no orders. */
    refund_rate: number | null;
    /** Pre-tax refunded in the period / gross_revenue, or null with no revenue. */
    revenue_refunded_share: number | null;
    orders: number;
    average_order_value: number | null;
    pizzas_sold: number;
    pizzas_offered: number;
    sell_through: number | null;
}

export type ServiceStatus = 'ended' | 'in_progress' | 'upcoming';

export interface ServiceRow {
    service_id: string;
    start_at: string;
    end_at: string;
    status: ServiceStatus;
    revenue: number;
    orders: number;
    pizzas_sold: number;
    pizzas_offered: number;
    sell_through: number | null;
    sold_out_after_seconds: number | null;
}

export interface ProductRow {
    product_id: string;
    title: string;
    class: 'pizza' | 'other';
    qty: number;
    revenue: number;
}

export interface Funnel {
    tracking_since: string;
    counted_from: string;
    partial: boolean;
    with_items: number;
    started_checkout: number;
    paid: number;
}

export interface Customers {
    customers: number;
    returning_customers: number;
    orders_with_email: number;
    orders_from_returning: number;
    anonymous_orders: number;
}

export interface AfterOpenBucket {
    bucket: string;
    orders: number;
}

export interface HourBucket {
    hour: number;
    orders: number;
}

export interface Timing {
    after_open: AfterOpenBucket[];
    hour_of_day: HourBucket[];
}

export interface RecentOrder {
    id: string;
    pickup_code: number | null;
    closed_at: string;
    item_count: number;
    revenue: number;
}

export interface DashboardReport {
    range: {
        key: DashboardRangeKey;
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
    };
    timezone: string;
    generated_at: string;
    kpis: { current: KpiSet; previous: KpiSet | null };
    services: ServiceRow[];
    top_products: ProductRow[];
    funnel: Funnel;
    customers: Customers;
    timing: Timing;
    recent_orders: RecentOrder[];
}
