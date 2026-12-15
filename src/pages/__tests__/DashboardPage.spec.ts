import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref, shallowRef } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { i18n as makeI18n } from '@/plugins/i18n'
import DashboardPage from '../DashboardPage.vue'
import { makeReport, kpis } from '@/components/dashboard/__tests__/reportFixture'
import type { DashboardReport } from '@/types/report'

const state = {
    range: ref('30d'),
    report: shallowRef<DashboardReport | null>(null),
    isLoading: ref(false),
    error: ref<unknown>(null),
    retry: vi.fn()
}

vi.mock('@/composables/useDashboardReport', () => ({ default: () => state }))

const push = vi.fn()
vi.mock('vue-router', async (importOriginal) => ({ ...(await importOriginal<typeof import('vue-router')>()), useRouter: () => ({ push }) }))

const i18n = makeI18n()

// Chart sections render ECharts, which jsdom can't draw; each chart has its own spec
const stubs = {
    PageTitle: { template: '<div><slot /></div>' },
    EChart: { template: '<div data-test="echart" />', props: ['option', 'label', 'height'] }
}

const mountPage = () => mount(DashboardPage, { global: { plugins: [i18n, createPinia()], stubs: { ...stubs, RouterLink: { template: '<a><slot /></a>' } } } })

describe('DashboardPage', () => {
    beforeEach(() => {
        state.report.value = null
        state.error.value = null
        state.isLoading.value = false
        state.retry.mockReset()
    })

    it('shows placeholders on the first load', () => {
        state.isLoading.value = true
        const wrapper = mountPage()

        expect(wrapper.find('[data-test="loading"]').exists()).toBe(true)
        expect(wrapper.find('[data-test="range-picker"]').exists()).toBe(true)
    })

    it('shows an error with a working retry when the report fails to load', async () => {
        state.error.value = new Error('offline')
        const wrapper = mountPage()

        expect(wrapper.find('[data-test="error"]').exists()).toBe(true)
        await wrapper.get('[data-test="retry"]').trigger('click')
        expect(state.retry).toHaveBeenCalled()
    })

    it('shows one friendly empty state for a shop with no sales or services', () => {
        state.report.value = makeReport()
        const wrapper = mountPage()

        expect(wrapper.find('[data-test="empty"]').text()).toContain('Reports appear after your first paid order.')
        expect(wrapper.find('[data-test="section-kpis"]').exists()).toBe(false)
    })

    it('shows the report sections once there is something to report', () => {
        state.report.value = makeReport({ kpis: { current: kpis({ orders: 3, revenue: 6000 }), previous: kpis() } })
        const wrapper = mountPage()

        expect(wrapper.find('[data-test="empty"]').exists()).toBe(false)
        expect(wrapper.find('[data-test="section-kpis"]').exists()).toBe(true)
    })

    it('changes the range from the picker', async () => {
        state.report.value = makeReport()
        const wrapper = mountPage()

        await wrapper.get('[data-range="90d"]').trigger('click')
        expect(state.range.value).toBe('90d')
    })

    it('shows the five headline figures with their change against the previous period', () => {
        state.report.value = makeReport({
            kpis: {
                current: kpis({ revenue: 14900, sales_tax: 1164, orders: 5, average_order_value: 2980, pizzas_sold: 7, pizzas_offered: 10, sell_through: 0.6 }),
                previous: kpis({ revenue: 4000, sales_tax: 360, orders: 1, average_order_value: 4000, pizzas_sold: 2, pizzas_offered: 8, sell_through: 0.25 })
            }
        })
        const wrapper = mountPage()
        const card = (key: string) => wrapper.get(`[data-kpi="${key}"]`)

        expect(wrapper.findAll('[data-test="kpi-card"]')).toHaveLength(7)
        expect(card('revenue').get('[data-test="kpi-value"]').text()).toBe('$149.00')
        expect(card('revenue').get('[data-test="kpi-hint"]').text()).toContain('$11.64')
        expect(card('revenue').get('[data-test="kpi-delta"]').text()).toContain('+273%')
        expect(card('orders').get('[data-test="kpi-value"]').text()).toBe('5')
        expect(card('aov').get('[data-test="kpi-delta"]').text()).toContain('−26%')
        expect(card('sell-through').get('[data-test="kpi-value"]').text()).toBe('60%')
        expect(card('sell-through').get('[data-test="kpi-delta"]').text()).toContain('+35 pts')
    })

    it('shows no comparison for "All time", and a dash for figures with nothing to divide by', () => {
        state.report.value = makeReport({ services: [], kpis: { current: kpis({ orders: 2, revenue: 600 }), previous: null } })
        const wrapper = mountPage()

        expect(wrapper.find('[data-test="kpi-delta"]').exists()).toBe(false)
        expect(wrapper.get('[data-kpi="sell-through"] [data-test="kpi-value"]').text()).toBe('—')
    })

    it('opens a service night\'s paid orders when its bar is selected', async () => {
        state.report.value = makeReport({
            kpis: { current: kpis({ orders: 1 }), previous: kpis() },
            services: [{ service_id: 'svc-1', start_at: '2026-12-05T01:00:00.000Z', end_at: '2026-12-05T04:00:00.000Z', status: 'ended', revenue: 2000, orders: 1, pizzas_sold: 1, pizzas_offered: 10, sell_through: 0.1, sold_out_after_seconds: null }]
        })
        push.mockReset()
        const wrapper = mountPage()

        wrapper.findAllComponents({ name: 'ServiceRevenueChart' })[0]!.vm.$emit('select-service', 'svc-1')
        expect(push).toHaveBeenCalledWith({ name: 'carts', query: { service_id: 'svc-1' } })
    })

    it('lists recent orders linking to their carts', () => {
        state.report.value = makeReport({
            kpis: { current: kpis({ orders: 1 }), previous: kpis() },
            recent_orders: [{ id: 'cart-1', pickup_code: 142, closed_at: '2026-12-05T01:10:00.000Z', item_count: 3, revenue: 5400 }]
        })
        const wrapper = mountPage()
        const row = wrapper.get('[data-test="recent-order"]')

        expect(row.text()).toContain('142')
        expect(row.text()).toContain('$54.00')
    })

    it('notes refunds on the revenue card and fully refunded orders on the paid orders card', () => {
        state.report.value = makeReport({ kpis: { current: kpis({ orders: 5, revenue: 1841, sales_tax: 166, refunds: 4860, fully_refunded_orders: 1 }), previous: kpis() } })
        const wrapper = mountPage()

        expect(wrapper.get('[data-kpi="revenue"] [data-test="kpi-hint"]').text()).toContain('after $48.60 refunded')
        expect(wrapper.get('[data-kpi="orders"] [data-test="kpi-hint"]').text()).toBe('1 fully refunded')
    })

    it('shows the refunds card and the refund rate against the previous period', () => {
        state.report.value = makeReport({
            kpis: {
                current: kpis({ orders: 4, revenue: 6000, gross_revenue: 8000, refunds: 2180, refund_count: 1, refunded_orders: 1, refund_rate: 0.25, revenue_refunded_share: 0.25 }),
                previous: kpis({ orders: 5, revenue: 9000, gross_revenue: 9000, refunds: 1000, refund_count: 2, refunded_orders: 1, refund_rate: 0.2, revenue_refunded_share: 0.1 })
            }
        })
        const wrapper = mountPage()
        const card = (key: string) => wrapper.get(`[data-kpi="${key}"]`)

        expect(card('refunds').get('[data-test="kpi-value"]').text()).toBe('$21.80')
        expect(card('refunds').get('[data-test="kpi-hint"]').text()).toBe('1 refund')
        expect(card('refunds').get('[data-test="kpi-delta"]').text()).toContain('+118%')
        expect(card('refund-rate').get('[data-test="kpi-value"]').text()).toBe('25%')
        expect(card('refund-rate').get('[data-test="kpi-hint"]').text()).toBe('25% of revenue refunded')
        expect(card('refund-rate').get('[data-test="kpi-delta"]').text()).toContain('+5 pts')
    })

    it('shows plural refunds and a dash for the rate when nothing was paid', () => {
        state.report.value = makeReport({ services: [{ service_id: 's', start_at: '2026-12-05T01:00:00.000Z', end_at: '2026-12-05T04:00:00.000Z', status: 'ended', revenue: 0, orders: 0, pizzas_sold: 0, pizzas_offered: 10, sell_through: 0, sold_out_after_seconds: null }],
            kpis: { current: kpis({ refunds: 500, refund_count: 2 }), previous: null } })
        const wrapper = mountPage()

        expect(wrapper.get('[data-kpi="refunds"] [data-test="kpi-hint"]').text()).toBe('2 refunds')
        expect(wrapper.get('[data-kpi="refund-rate"] [data-test="kpi-value"]').text()).toBe('—')
    })
})
