import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/plugins/i18n'
import KpiCard from '../KpiCard.vue'
import type { Delta } from '@/utils/dashboard'

const mountCard = (delta: Delta, extra: Record<string, unknown> = {}) =>
    mount(KpiCard, { props: { label: 'Revenue', value: '$4,123.00', delta, ...extra }, global: { plugins: [i18n()] } })

describe('KpiCard', () => {
    it('shows the figure and a relative change', () => {
        const wrapper = mountCard({ kind: 'up', ratio: 0.123 })

        expect(wrapper.get('[data-test="kpi-value"]').text()).toBe('$4,123.00')
        expect(wrapper.get('[data-test="kpi-delta"]').text()).toContain('+12%')
    })

    it('shows a fall with a minus sign', () => {
        expect(mountCard({ kind: 'down', ratio: -0.2 }).get('[data-test="kpi-delta"]').text()).toContain('−20%')
    })

    it('shows percentage points for ratios', () => {
        expect(mountCard({ kind: 'up', ratio: 0.06 }, { points: true }).get('[data-test="kpi-delta"]').text()).toContain('+6 pts')
        expect(mountCard({ kind: 'up', ratio: 0.01 }, { points: true }).get('[data-test="kpi-delta"]').text()).toContain('+1 pt ')
    })

    it('says "New" instead of an infinite change, and hides the comparison when there is none', () => {
        expect(mountCard({ kind: 'new', ratio: null }).get('[data-test="kpi-delta"]').text()).toContain('New')
        expect(mountCard({ kind: 'none', ratio: null }).find('[data-test="kpi-delta"]').exists()).toBe(false)
    })

    it('shows a hint line when given', () => {
        expect(mountCard({ kind: 'none', ratio: null }, { hint: 'Pre-tax' }).get('[data-test="kpi-hint"]').text()).toBe('Pre-tax')
    })
})
