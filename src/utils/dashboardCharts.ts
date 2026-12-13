import { formatInTimeZone } from 'date-fns-tz';
import type { EChartsOption } from 'echarts';
import type { AfterOpenBucket, Funnel, HourBucket, ProductRow, ServiceRow } from '@/types/report';
import { formatDuration, formatRatio, share } from './dashboard';

// Pure ECharts option builders for the dashboard (specs/007-admin-dashboard). Components pass
// in colours, a money formatter and translated labels, so these never touch the DOM or i18n and
// can be unit-tested. Chart rules from the dataviz skill: one y-axis per chart (never dual-axis),
// thin bars with rounded data ends, recessive axes, tooltips on hover, colour by meaning.

export interface ChartColors {
    revenue: string;
    pizza: string;
    other: string;
    muted: string;
    track: string;
    funnel: [string, string, string];
}

const FALLBACK_COLORS: ChartColors = {
    revenue: '#2a78d6',
    pizza: '#2a78d6',
    other: '#eb6834',
    muted: '#a3a3a3',
    track: '#e5e5e5',
    funnel: ['#86b6ef', '#3987e5', '#1c5cab']
};

/** The --chart-* tokens from assets/main.css, with the validated light palette as fallback. */
export function chartColors(): ChartColors {
    if (typeof document === 'undefined') {
        return FALLBACK_COLORS;
    }

    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;

    return {
        revenue: read('--chart-revenue', FALLBACK_COLORS.revenue),
        pizza: read('--chart-pizza', FALLBACK_COLORS.pizza),
        other: read('--chart-other', FALLBACK_COLORS.other),
        muted: read('--chart-muted', FALLBACK_COLORS.muted),
        track: read('--chart-track', FALLBACK_COLORS.track),
        funnel: [
            read('--chart-funnel-1', FALLBACK_COLORS.funnel[0]),
            read('--chart-funnel-2', FALLBACK_COLORS.funnel[1]),
            read('--chart-funnel-3', FALLBACK_COLORS.funnel[2])
        ]
    };
}

export type Money = (cents: number) => string;

/** A service night's label in the shop's zone, e.g. "Thu Dec 4". */
export function serviceLabel(startAt: string, timezone: string): string {
    return formatInTimeZone(new Date(startAt), timezone, 'EEE MMM d');
}

// Rounded data end (4px), anchored to the baseline
const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];
const BAR_RADIUS_HORIZONTAL: [number, number, number, number] = [0, 4, 4, 0];

const baseGrid = { left: 8, right: 16, top: 16, bottom: 8, containLabel: true };

export interface ServiceRevenueLabels {
    revenue: string;
    orders: string;
    inProgress: string;
    upcoming: string;
}

/**
 * Pre-tax revenue per service night, one bar each. Paid orders are in the tooltip rather than
 * on a second y-axis. A night still running or still to come is drawn muted and says so.
 */
export function serviceRevenueOption(
    rows: ServiceRow[],
    opts: { timezone: string; money: Money; labels: ServiceRevenueLabels; colors?: ChartColors }
): EChartsOption {
    const colors = opts.colors ?? chartColors();
    const { labels, money } = opts;

    const data = rows.map((row) => ({
        value: row.revenue / 100,
        serviceId: row.service_id,
        orders: row.orders,
        status: row.status,
        itemStyle: { color: row.status === 'ended' ? colors.revenue : colors.muted, borderRadius: BAR_RADIUS }
    }));

    return {
        grid: baseGrid,
        tooltip: {
            trigger: 'item',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter: (params: any) => {
                const d = params.data;
                const note = d.status === 'in_progress' ? ` · ${labels.inProgress}` : d.status === 'upcoming' ? ` · ${labels.upcoming}` : '';
                return `${params.name}${note}<br/>${labels.revenue}: ${money(Math.round(d.value * 100))}<br/>${labels.orders}: ${d.orders}`;
            }
        },
        xAxis: { type: 'category', data: rows.map((row) => serviceLabel(row.start_at, opts.timezone)) },
        yAxis: { type: 'value', axisLabel: { formatter: (value: number) => money(value * 100) } },
        series: [{ type: 'bar', name: labels.revenue, data, barMaxWidth: 28, cursor: 'pointer' }]
    };
}

export interface SellThroughLabels {
    sold: string;
    offered: string;
    soldOutIn: string;
    inProgress: string;
}

/**
 * US2: pizzas sold against pizzas offered per night. The sold bar sits on a light "offered"
 * track; nights that sold out carry their sell-out time as a label. Nights with no pizzas
 * offered, and nights still to come, are left out.
 */
export function sellThroughOption(
    rows: ServiceRow[],
    opts: { timezone: string; labels: SellThroughLabels; colors?: ChartColors }
): EChartsOption {
    const colors = opts.colors ?? chartColors();
    const { labels } = opts;
    const nights = sellThroughRows(rows);
    // Label only the fastest sell-outs: a label on every bar collides over a long range
    const labelled = new Set(fastestSellouts(nights, SELL_OUT_LABELS).map((row) => row.service_id));

    return {
        grid: { ...baseGrid, top: 36 },
        legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, data: [labels.sold, labels.offered] },
        tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter: (params: any) => {
                const row = nights[params[0].dataIndex]!;
                const lines = [`${params[0].name}${row.status === 'in_progress' ? ` · ${labels.inProgress}` : ''}`,
                    `${labels.sold}: ${row.pizzas_sold} / ${row.pizzas_offered} (${formatRatio(row.sell_through)})`];

                if (row.sold_out_after_seconds != null) {
                    lines.push(`${labels.soldOutIn} ${formatDuration(row.sold_out_after_seconds)}`);
                }

                return lines.join('<br/>');
            }
        },
        xAxis: { type: 'category', data: nights.map((row) => serviceLabel(row.start_at, opts.timezone)) },
        yAxis: { type: 'value', minInterval: 1 },
        series: [
            {
                type: 'bar',
                name: labels.offered,
                data: nights.map((row) => row.pizzas_offered),
                itemStyle: { color: colors.track, borderRadius: BAR_RADIUS },
                barMaxWidth: 28,
                barGap: '-100%',
                silent: true,
                z: 1
            },
            {
                type: 'bar',
                name: labels.sold,
                data: nights.map((row) => ({
                    value: row.pizzas_sold,
                    itemStyle: { color: row.status === 'in_progress' ? colors.muted : colors.pizza, borderRadius: BAR_RADIUS },
                    label: labelled.has(row.service_id)
                        ? { show: true, position: 'top', formatter: formatDuration(row.sold_out_after_seconds!), fontSize: 11 }
                        : { show: false }
                })),
                barMaxWidth: 28,
                z: 2
            }
        ]
    };
}

/** How many of the fastest sell-outs carry their time as a label (the rest are in the tooltip). */
export const SELL_OUT_LABELS = 3;

/** The `n` nights that sold out fastest, fastest first. */
export function fastestSellouts(rows: ServiceRow[], n: number): ServiceRow[] {
    return rows
        .filter((row) => row.sold_out_after_seconds != null)
        .sort((a, b) => a.sold_out_after_seconds! - b.sold_out_after_seconds!)
        .slice(0, n);
}

/** The nights the sell-through chart shows: started, and offering pizzas. */
export function sellThroughRows(rows: ServiceRow[]): ServiceRow[] {
    return rows.filter((row) => row.status !== 'upcoming' && row.pizzas_offered > 0);
}

export interface TopProductsLabels {
    pizza: string;
    other: string;
    sold: string;
    revenue: string;
}

/**
 * US2: best sellers by quantity, horizontal so names stay readable, best at the top. Pizzas and
 * other items are two series, so the legend names the two colours.
 */
export function topProductsOption(
    rows: ProductRow[],
    opts: { money: Money; labels: TopProductsLabels; colors?: ChartColors }
): EChartsOption {
    const colors = opts.colors ?? chartColors();
    const { labels, money } = opts;
    // A category y-axis draws from the bottom up; reverse so the best seller is on top
    const ordered = [...rows].reverse();
    const seriesFor = (kind: ProductRow['class'], name: string, color: string) => ({
        type: 'bar' as const,
        name,
        data: ordered.map((row) => (row.class === kind ? { value: row.qty, revenue: row.revenue } : null)),
        itemStyle: { color, borderRadius: BAR_RADIUS_HORIZONTAL },
        barMaxWidth: 18,
        barGap: '-100%'
    });

    return {
        grid: { ...baseGrid, top: 36 },
        legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, data: [labels.pizza, labels.other] },
        tooltip: {
            trigger: 'item',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter: (params: any) => `${params.name}<br/>${labels.sold}: ${params.data.value}<br/>${labels.revenue}: ${money(params.data.revenue)}`
        },
        xAxis: { type: 'value', minInterval: 1 },
        yAxis: { type: 'category', data: ordered.map((row) => row.title), axisLabel: { width: 140, overflow: 'truncate' } },
        series: [seriesFor('pizza', labels.pizza, colors.pizza), seriesFor('other', labels.other, colors.other)]
    };
}

export interface FunnelLabels {
    withItems: string;
    startedCheckout: string;
    paid: string;
    ofPrevious: string;
}

/** The three funnel steps with each one's conversion from the step before (null for the first, or when the step before is 0). */
export function funnelSteps(funnel: Funnel, labels: FunnelLabels) {
    return [
        { name: labels.withItems, value: funnel.with_items, conversion: null as number | null },
        { name: labels.startedCheckout, value: funnel.started_checkout, conversion: share(funnel.started_checkout, funnel.with_items) },
        { name: labels.paid, value: funnel.paid, conversion: share(funnel.paid, funnel.started_checkout) }
    ];
}

/**
 * US3: carts with items → started checkout → paid. A one-hue ordinal ramp (validated), fixed
 * step order, and labels with each step's count and its conversion from the step before.
 */
export function funnelOption(funnel: Funnel, opts: { labels: FunnelLabels; colors?: ChartColors }): EChartsOption {
    const colors = opts.colors ?? chartColors();
    const steps = funnelSteps(funnel, opts.labels);
    const stepLabel = (step: (typeof steps)[number]) =>
        step.conversion == null ? `${step.value}` : `${step.value} · ${formatRatio(step.conversion)} ${opts.labels.ofPrevious}`;

    return {
        tooltip: {
            trigger: 'item',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter: (params: any) => `${params.name}: ${stepLabel(steps[params.dataIndex]!)}`
        },
        series: [{
            type: 'funnel',
            sort: 'none',
            left: 0,
            width: '50%',
            top: 8,
            bottom: 8,
            min: 0,
            // Never 0, so an empty funnel draws flat instead of dividing by zero
            max: Math.max(funnel.with_items, 1),
            minSize: '4%',
            gap: 2,
            label: { show: true, position: 'right', lineHeight: 18, width: 150, overflow: 'break', formatter: (params: { dataIndex: number; name: string }) => `${params.name}\n${stepLabel(steps[params.dataIndex]!)}` },
            labelLine: { show: false },
            data: steps.map((step, i) => ({ name: step.name, value: step.value, itemStyle: { color: colors.funnel[i] } }))
        }]
    };
}

/** "5-10" → "5–10", for axis labels. */
export const bucketLabel = (bucket: string) => bucket.replace('-', '–');

/** 0 → "12 am", 17 → "5 pm". */
export const hourLabel = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;

/** Index of the largest count, or -1 when every count is 0. */
export function peakIndex(counts: number[]): number {
    const max = Math.max(0, ...counts);
    return max > 0 ? counts.indexOf(max) : -1;
}

/** One-series column chart where only the peak column carries its count as a label. */
function countColumns(categories: string[], counts: number[], opts: { seriesName: string; axisName: string; colors: ChartColors }): EChartsOption {
    const peak = peakIndex(counts);

    return {
        grid: { ...baseGrid, bottom: 24 },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        xAxis: { type: 'category', data: categories, name: opts.axisName, nameLocation: 'middle', nameGap: 28, axisLabel: { hideOverlap: true } },
        yAxis: { type: 'value', minInterval: 1 },
        series: [{
            type: 'bar',
            name: opts.seriesName,
            barMaxWidth: 22,
            itemStyle: { color: opts.colors.revenue, borderRadius: BAR_RADIUS },
            data: counts.map((value, i) => ({ value, label: { show: i === peak, position: 'top', fontSize: 11, formatter: () => new Intl.NumberFormat('en-US').format(value) } }))
        }]
    };
}

/** US4: paid orders by minutes after the service opened, so the opening rush shows. */
export function afterOpenOption(buckets: AfterOpenBucket[], opts: { seriesName: string; axisName: string; colors?: ChartColors }): EChartsOption {
    return countColumns(buckets.map((b) => bucketLabel(b.bucket)), buckets.map((b) => b.orders), { ...opts, colors: opts.colors ?? chartColors() });
}

/** US4: paid orders by hour of day in the shop's zone (the server buckets them; all 24 hours). */
export function hourOfDayOption(hours: HourBucket[], opts: { seriesName: string; axisName: string; formatHour?: (hour: number) => string; colors?: ChartColors }): EChartsOption {
    const format = opts.formatHour ?? hourLabel;
    return countColumns(hours.map((h) => format(h.hour)), hours.map((h) => h.orders), { ...opts, colors: opts.colors ?? chartColors() });
}

export { BAR_RADIUS, BAR_RADIUS_HORIZONTAL, baseGrid };
