import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { i18n } from '@/plugins/i18n'
import KitchenTicketCard from '../KitchenTicketCard.vue'
import type { KitchenTicket } from '@/utils/kitchenTickets'

const now = Date.parse('2026-12-20T18:00:00Z')

function mountCard(extra: Partial<KitchenTicket> = {}) {
    const ticket: KitchenTicket = {
        id: 'c1',
        pickup_code: '42',
        kitchen_status: 'queued',
        kitchen_status_updated_at: new Date(now - 60_000).toISOString(),
        customer_note: null,
        items: [{ quantity: 2, name: 'Margherita' }],
        ...extra
    }

    return mount(KitchenTicketCard, { props: { ticket, now }, global: { plugins: [i18n(), createPinia()] } })
}

describe('KitchenTicketCard customer details', () => {
    it('shows the customer name and a tap-to-call phone link', () => {
        const card = mountCard({ customer_name: 'Ada Lovelace', customer_phone: '+15555550123' })
        const phone = card.get('[data-test="customer-phone"]')

        expect(card.get('[data-test="customer-name"]').text()).toBe('Ada Lovelace')
        expect(phone.text()).toBe('(555) 555-0123')
        expect(phone.attributes('href')).toBe('tel:+15555550123')
        expect(phone.attributes('aria-label')).toBe('Call (555) 555-0123')
    })

    it('shows neither when the order has no name or phone', () => {
        const card = mountCard({ customer_name: null, customer_phone: null })

        expect(card.find('[data-test="customer-name"]').exists()).toBe(false)
        expect(card.find('[data-test="customer-phone"]').exists()).toBe(false)
    })
})
