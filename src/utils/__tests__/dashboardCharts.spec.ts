import { describe, it, expect } from 'vitest'
import { serviceLabel, serviceRevenueOption, sellThroughOption, topProductsOption, funnelOption, funnelSteps, afterOpenOption, hourOfDayOption, hourLabel, peakIndex, fastestSellouts, type ChartColors } from '../dashboardCharts'
import type { ServiceRow } from '@/types/report'

const colors: ChartColors = { revenue: 'REV', pizza: 'PIZ', other: 'OTH', muted: 'MUT', track: 'TRK', funnel: ['F1', 'F2', 'F3'] }
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`
const LA = 'America/Los_Angeles'

const row = (overrides: Partial<ServiceRow> = {}): ServiceRow => ({
    service_id: 's1', start_at: '2026-12-05T01:00:00.000Z', end_at: '2026-12-05T04:00:00.000Z', status: 'ended',
    revenue: 98000, orders: 36, pizzas_sold: 60, pizzas_offered: 60, sell_through: 1, sold_out_after_seconds: 1834,
    ...overrides
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const seriesData = (option: any, i = 0) => option.series[i].data

describe('serviceLabel', () => {
    it('names the night in the shop\'s zone, not UTC', () => {
        // 01:00 UTC on Dec 5 is 5 pm on Friday Dec 4 in Los Angeles
        expect(serviceLabel('2026-12-05T01:00:00.000Z', LA)).toBe('Fri Dec 4')
        expect(serviceLabel('2026-12-05T01:00:00.000Z', 'Europe/London')).toBe('Sat Dec 5')
    })
})

describe('serviceRevenueOption', () => {
    const labels = { revenue: 'Revenue', orders: 'Paid orders', inProgress: 'In progress', upcoming: 'Upcoming' }

    it('draws one revenue bar per service in dollars, on a single y-axis', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = serviceRevenueOption([row(), row({ service_id: 's2', revenue: 4300, orders: 2 })], { timezone: LA, money, labels, colors })

        expect(option.xAxis.data).toEqual(['Fri Dec 4', 'Fri Dec 4'])
        expect(Array.isArray(option.yAxis)).toBe(false)
        expect(option.series).toHaveLength(1)
        expect(seriesData(option).map((d: { value: number }) => d.value)).toEqual([980, 43])
        expect(seriesData(option)[0]).toMatchObject({ serviceId: 's1', orders: 36, itemStyle: { color: 'REV' } })
        expect(option.yAxis.axisLabel.formatter(980)).toBe('$980.00')
    })

    it('mutes nights still running or still to come, and says so in the tooltip', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = serviceRevenueOption([row({ status: 'in_progress', revenue: 2000, orders: 1 })], { timezone: LA, money, labels, colors })
        const [bar] = seriesData(option)

        expect(bar.itemStyle.color).toBe('MUT')
        expect(option.tooltip.formatter({ name: 'Fri Dec 4', data: bar })).toBe('Fri Dec 4 · In progress<br/>Revenue: $20.00<br/>Paid orders: 1')
    })

    it('handles a single service and no services without errors', () => {
        expect(() => serviceRevenueOption([row()], { timezone: LA, money, labels, colors })).not.toThrow()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const empty: any = serviceRevenueOption([], { timezone: LA, money, labels, colors })
        expect(empty.series[0].data).toEqual([])
    })
})

describe('sellThroughOption', () => {
    const labels = { sold: 'Sold', offered: 'Offered', soldOutIn: 'Sold out in', inProgress: 'In progress' }
    const rows = [
        row({ service_id: 'sold-out', pizzas_sold: 60, pizzas_offered: 60, sell_through: 1, sold_out_after_seconds: 1834 }),
        row({ service_id: 'partial', pizzas_sold: 25, pizzas_offered: 45, sell_through: 25 / 45, sold_out_after_seconds: null }),
        row({ service_id: 'sides', pizzas_sold: 0, pizzas_offered: 0, sell_through: null, sold_out_after_seconds: null }),
        row({ service_id: 'live', status: 'in_progress', pizzas_sold: 28, pizzas_offered: 40, sell_through: 0.7, sold_out_after_seconds: null }),
        row({ service_id: 'later', status: 'upcoming', pizzas_sold: 0, pizzas_offered: 40, sell_through: 0, sold_out_after_seconds: null })
    ]

    it('draws sold on an offered track, leaving out no-pizza and upcoming nights', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = sellThroughOption(rows, { timezone: LA, labels, colors })
        const [offered, sold] = option.series

        expect(offered.data).toEqual([60, 45, 40])
        expect(offered.itemStyle.color).toBe('TRK')
        expect(offered.barGap).toBe('-100%')
        expect(sold.data.map((d: { value: number }) => d.value)).toEqual([60, 25, 28])
        expect(Array.isArray(option.yAxis)).toBe(false)
    })

    it('labels only sold-out nights with their sell-out time, and mutes a running night', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = sellThroughOption(rows, { timezone: LA, labels, colors })
        const sold = option.series[1].data

        expect(sold[0].label).toMatchObject({ show: true, formatter: '30:34' })
        expect(sold[1].label.show).toBe(false)
        expect(sold[0].itemStyle.color).toBe('PIZ')
        expect(sold[2].itemStyle.color).toBe('MUT')
        expect(option.tooltip.formatter([{ name: 'Fri Dec 4', dataIndex: 1 }])).toBe('Fri Dec 4<br/>Sold: 25 / 45 (56%)')
        expect(option.tooltip.formatter([{ name: 'Fri Dec 4', dataIndex: 0 }])).toContain('Sold out in 30:34')
    })
})

describe('topProductsOption', () => {
    const labels = { pizza: 'Pizza', other: 'Other items', sold: 'Sold', revenue: 'Revenue' }
    const products = [
        { product_id: 'a', title: 'Lemonade', class: 'other' as const, qty: 7, revenue: 2100 },
        { product_id: 'b', title: 'Pepperoni', class: 'pizza' as const, qty: 5, revenue: 11000 },
        { product_id: 'c', title: 'Margherita', class: 'pizza' as const, qty: 5, revenue: 10000 }
    ]

    it('puts the best seller on top and splits pizzas from other items by series', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = topProductsOption(products, { money, labels, colors })
        const [pizza, other] = option.series

        expect(option.yAxis.data).toEqual(['Margherita', 'Pepperoni', 'Lemonade'])
        expect(pizza).toMatchObject({ name: 'Pizza', itemStyle: { color: 'PIZ' } })
        expect(other).toMatchObject({ name: 'Other items', itemStyle: { color: 'OTH' } })
        expect(pizza.data).toEqual([{ value: 5, revenue: 10000 }, { value: 5, revenue: 11000 }, null])
        expect(other.data).toEqual([null, null, { value: 7, revenue: 2100 }])
        expect(option.legend.data).toEqual(['Pizza', 'Other items'])
    })

    it('shows quantity and pre-tax revenue on hover', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = topProductsOption(products, { money, labels, colors })
        expect(option.tooltip.formatter({ name: 'Pepperoni', data: { value: 5, revenue: 11000 } })).toBe('Pepperoni<br/>Sold: 5<br/>Revenue: $110.00')
    })
})

describe('funnelOption', () => {
    const labels = { withItems: 'Added items', startedCheckout: 'Started checkout', paid: 'Paid', ofPrevious: 'of previous' }
    const funnel = { tracking_since: '', counted_from: '', partial: false, with_items: 210, started_checkout: 172, paid: 151 }

    it('keeps the three steps in order, coloured by the ordinal ramp', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = funnelOption(funnel, { labels, colors })
        const [series] = option.series

        expect(series.sort).toBe('none')
        expect(series.data.map((d: { name: string; value: number }) => [d.name, d.value])).toEqual([['Added items', 210], ['Started checkout', 172], ['Paid', 151]])
        expect(series.data.map((d: { itemStyle: { color: string } }) => d.itemStyle.color)).toEqual(['F1', 'F2', 'F3'])
    })

    it('labels each step with its count and conversion from the step before', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = funnelOption(funnel, { labels, colors })
        const label = (i: number) => option.series[0].label.formatter({ dataIndex: i, name: option.series[0].data[i].name })

        expect(label(0)).toBe('Added items\n210')
        expect(label(1)).toBe('Started checkout\n172 · 82% of previous')
        expect(label(2)).toBe('Paid\n151 · 88% of previous')
    })

    it('never shows NaN for an empty funnel', () => {
        const empty = { ...funnel, with_items: 0, started_checkout: 0, paid: 0 }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = funnelOption(empty, { labels, colors })

        expect(option.series[0].max).toBe(1)
        expect(funnelSteps(empty, labels).map((s) => s.conversion)).toEqual([null, null, null])
        expect(option.series[0].label.formatter({ dataIndex: 1, name: 'Started checkout' })).toBe('Started checkout\n0')
    })
})

describe('order timing charts', () => {
    const buckets = ['0-5', '5-10', '10-15', '15-20', '20-25', '25-30', '30-35', '35-40', '40-45', '45-50', '50-55', '55-60', '60-90', '90-120', '120+']
        .map((bucket, i) => ({ bucket, orders: [41, 30, 12, 6, 4, 3, 2, 2, 1, 1, 0, 0, 3, 1, 0][i]! }))

    it('labels buckets with an en dash and marks only the peak with its count', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = afterOpenOption(buckets, { seriesName: 'Paid orders', axisName: 'Minutes after opening', colors })
        const data = option.series[0].data

        expect(option.xAxis.data.slice(0, 2)).toEqual(['0–5', '5–10'])
        expect(option.xAxis.data.at(-1)).toBe('120+')
        expect(data.filter((d: { label: { show: boolean } }) => d.label.show)).toHaveLength(1)
        expect(data[0]).toMatchObject({ value: 41, label: { show: true } })
        expect(option.series).toHaveLength(1)
    })

    it('shows all 24 hours as clock times', () => {
        const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: hour === 17 ? 9 : 0 }))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = hourOfDayOption(hours, { seriesName: 'Paid orders', axisName: 'Hour of day', colors })

        expect(option.xAxis.data).toHaveLength(24)
        expect(option.xAxis.data[0]).toBe('12 am')
        expect(option.xAxis.data[17]).toBe('5 pm')
        expect(option.series[0].data[17].label.show).toBe(true)
    })

    it('labels nothing when there are no orders', () => {
        expect(peakIndex([0, 0, 0])).toBe(-1)
        expect(hourLabel(12)).toBe('12 pm')
    })
})

describe('sell-through labels over a long range', () => {
    it('labels only the three fastest sell-outs', () => {
        const nights = [1834, 900, 2400, 1200, 3000].map((seconds, i) =>
            row({ service_id: `n${i}`, start_at: `2026-11-0${i + 1}T01:00:00.000Z`, pizzas_sold: 40, pizzas_offered: 40, sell_through: 1, sold_out_after_seconds: seconds }))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = sellThroughOption(nights, { timezone: LA, labels: { sold: 'Sold', offered: 'Offered', soldOutIn: 'Sold out in', inProgress: 'In progress' }, colors })
        const shown = option.series[1].data.map((d: { label: { show: boolean } }) => d.label.show)

        expect(shown).toEqual([true, true, false, true, false])
        expect(fastestSellouts(nights, 3).map((n) => n.service_id)).toEqual(['n1', 'n3', 'n0'])
    })
})
