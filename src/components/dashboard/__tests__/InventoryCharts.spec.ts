import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/plugins/i18n'
import SellThroughChart from '../SellThroughChart.vue'
import TopProductsChart from '../TopProductsChart.vue'
import type { ServiceRow } from '@/types/report'

// ECharts can't draw in jsdom; the stub captures the option each chart hands it
const EChart = { name: 'EChart', template: '<div data-test="echart" />', props: ['option', 'label', 'height'] }
const mountWith = (component: unknown, props: Record<string, unknown>) =>
    mount(component as never, { props, global: { plugins: [i18n()], stubs: { EChart } } } as never)

const night = (overrides: Partial<ServiceRow>): ServiceRow => ({
    service_id: 's', start_at: '2026-12-05T01:00:00.000Z', end_at: '2026-12-05T04:00:00.000Z', status: 'ended',
    revenue: 0, orders: 0, pizzas_sold: 0, pizzas_offered: 0, sell_through: null, sold_out_after_seconds: null, ...overrides
})

describe('SellThroughChart', () => {
    it('charts a sold-out and a not-sold-out night, labelling only the sell-out', () => {
        const wrapper = mountWith(SellThroughChart, {
            timezone: 'America/Los_Angeles',
            services: [
                night({ service_id: 'a', pizzas_sold: 60, pizzas_offered: 60, sell_through: 1, sold_out_after_seconds: 1834 }),
                night({ service_id: 'b', pizzas_sold: 25, pizzas_offered: 45, sell_through: 25 / 45 })
            ]
        })
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = wrapper.getComponent(EChart).props('option')

        expect(option.series[1].data.map((d: { value: number }) => d.value)).toEqual([60, 25])
        expect(option.series[1].data[0].label.formatter).toBe('30:34')
        expect(option.series[1].data[1].label.show).toBe(false)
        expect(option.series[0].name).toBe('Pizzas offered')
    })

    it('shows its empty state when no night offered pizzas', () => {
        const wrapper = mountWith(SellThroughChart, { timezone: 'America/Los_Angeles', services: [night({ pizzas_offered: 0 })] })

        expect(wrapper.get('[data-test="section-empty"]').text()).toBe('No pizzas were offered in this range')
        expect(wrapper.find('[data-test="echart"]').exists()).toBe(false)
    })
})

describe('TopProductsChart', () => {
    it('charts the products and shows its empty state when there are none', () => {
        const withProducts = mountWith(TopProductsChart, { products: [{ product_id: 'p', title: 'Margherita', class: 'pizza', qty: 5, revenue: 10000 }] })
        expect(withProducts.find('[data-test="echart"]').exists()).toBe(true)

        const empty = mountWith(TopProductsChart, { products: [] })
        expect(empty.get('[data-test="section-empty"]').text()).toBe('No products sold in this range')
    })
})
