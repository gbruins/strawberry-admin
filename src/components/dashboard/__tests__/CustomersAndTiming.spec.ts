import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/plugins/i18n'
import CustomersCard from '../CustomersCard.vue'
import OrderTimingCharts from '../OrderTimingCharts.vue'
import { makeReport } from './reportFixture'
import type { Customers } from '@/types/report'

const EChart = { name: 'EChart', template: '<div data-test="echart" />', props: ['option', 'label', 'height'] }
const global = { plugins: [i18n()], stubs: { EChart } }
const customers = (overrides: Partial<Customers> = {}): Customers => ({ customers: 118, returning_customers: 31, orders_with_email: 151, orders_from_returning: 44, anonymous_orders: 0, ...overrides })

describe('CustomersCard', () => {
    it('shows customers, returning customers and the share of orders from them', () => {
        const wrapper = mount(CustomersCard, { props: { customers: customers() }, global })
        const tile = (key: string) => wrapper.get(`[data-tile="${key}"] dd`).text()

        expect(tile('customers')).toBe('118')
        expect(tile('returning')).toBe('31')
        expect(tile('share')).toBe('29%')
        expect(wrapper.find('[data-test="anonymous-note"]').exists()).toBe(false)
    })

    it('shows a dash rather than NaN when no order had an email, and notes anonymous orders', () => {
        const wrapper = mount(CustomersCard, { props: { customers: customers({ customers: 0, returning_customers: 0, orders_with_email: 0, orders_from_returning: 0, anonymous_orders: 3 }) }, global })

        expect(wrapper.get('[data-tile="share"] dd').text()).toBe('—')
        expect(wrapper.get('[data-test="anonymous-note"]').text()).toContain('3 orders had no email')
    })
})

describe('OrderTimingCharts', () => {
    it('draws both charts when there are paid orders', () => {
        const timing = makeReport().timing
        timing.after_open[0]!.orders = 4
        timing.hour_of_day[17]!.orders = 4

        const wrapper = mount(OrderTimingCharts, { props: { timing }, global })
        expect(wrapper.findAll('[data-test="echart"]')).toHaveLength(2)
    })

    it('explains a missing after-opening chart when no order had a service, and is empty with no orders', () => {
        const timing = makeReport().timing
        timing.hour_of_day[12]!.orders = 2
        const noService = mount(OrderTimingCharts, { props: { timing }, global })
        expect(noService.find('[data-test="after-open-empty"]').exists()).toBe(true)

        const none = mount(OrderTimingCharts, { props: { timing: makeReport().timing }, global })
        expect(none.get('[data-test="section-empty"]').text()).toBe('No paid orders in this range')
    })
})
