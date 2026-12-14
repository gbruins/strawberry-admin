import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { i18n } from '@/plugins/i18n'
import CartStatusBadge from '../CartStatusBadge.vue'

const stubs = { Format8601: { template: '<span />', props: ['date'] }, Tooltip: { template: '<span><slot /></span>' }, TooltipTrigger: { template: '<span><slot /></span>' }, TooltipContent: { template: '<span />' } }
const mountBadge = (props: Record<string, unknown>) => mount(CartStatusBadge, { props, global: { plugins: [i18n(), createPinia()], stubs } })

describe('CartStatusBadge refunds (specs/008-admin-refunds)', () => {
    it('shows Refunded or Partly refunded beside Closed', () => {
        expect(mountBadge({ closedAt: '2026-12-13T01:00:00Z', refundState: 'full' }).get('[data-test="refund-badge"]').text()).toBe('Refunded')
        expect(mountBadge({ closedAt: '2026-12-13T01:00:00Z', refundState: 'partial', withDate: true }).get('[data-test="refund-badge"]').text()).toBe('Partly refunded')
    })

    it('shows no refund badge for an order with no refunds, or an open cart', () => {
        expect(mountBadge({ closedAt: '2026-12-13T01:00:00Z', refundState: null }).find('[data-test="refund-badge"]').exists()).toBe(false)
        expect(mountBadge({ closedAt: null }).text()).toBe('Open')
    })
})
