import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { i18n } from '@/plugins/i18n'
import CheckoutFunnelChart from '../CheckoutFunnelChart.vue'
import type { Funnel } from '@/types/report'

const EChart = { name: 'EChart', template: '<div data-test="echart" />', props: ['option', 'label', 'height'] }
const funnel = (overrides: Partial<Funnel> = {}): Funnel => ({
    tracking_since: '2026-12-01T17:00:00.000Z', counted_from: '2026-12-01T17:00:00.000Z', partial: false,
    with_items: 210, started_checkout: 172, paid: 151, ...overrides
})
const mountChart = (f: Funnel) => mount(CheckoutFunnelChart, {
    props: { funnel: f, timezone: 'America/Los_Angeles' },
    global: { plugins: [i18n(), createPinia()], stubs: { EChart } }
})

describe('CheckoutFunnelChart', () => {
    it('charts the three steps', () => {
        const wrapper = mountChart(funnel())
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const option: any = wrapper.getComponent(EChart).props('option')

        expect(option.series[0].data.map((d: { value: number }) => d.value)).toEqual([210, 172, 151])
        expect(wrapper.find('[data-test="funnel-partial"]').exists()).toBe(false)
    })

    it('says when counting started for a range that reaches back before recording', () => {
        const wrapper = mountChart(funnel({ partial: true }))

        // Dec 1 17:00 UTC is 9 am Dec 1 in Los Angeles
        expect(wrapper.get('[data-test="funnel-partial"]').text()).toContain('Counting since Dec 1, 2026')
    })

    it('shows its empty state when no cart had items', () => {
        const wrapper = mountChart(funnel({ with_items: 0, started_checkout: 0, paid: 0 }))

        expect(wrapper.get('[data-test="section-empty"]').text()).toBe('No carts in this range')
    })
})
