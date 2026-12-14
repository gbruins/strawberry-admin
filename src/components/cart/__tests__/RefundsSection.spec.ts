import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { i18n } from '@/plugins/i18n'
import RefundsSection from '../RefundsSection.vue'
import type { OrderRefundState } from '@/types/refund'

// specs/008-admin-refunds: the order page's refunds section and refund dialog

const read = vi.fn()
const preview = vi.fn()
const create = vi.fn()

vi.mock('@/composables/useApi', () => ({
    default: (endpoint: string) => ({
        isLoading: { value: false },
        run: { 'cart.refunds.read': read, 'cart.refunds.preview': preview, 'cart.refunds.create': create }[endpoint],
        tryCatch: (f: () => Promise<unknown>) => f()
    })
}))
vi.mock('@/composables/useToast', () => ({ default: () => ({ successToast: vi.fn(), errorToast: vi.fn() }) }))

// Render the dialog inline instead of teleporting it, so the test can read and click inside it
const stubs = {
    Dialog: { template: '<div><slot /></div>' },
    DialogContent: { template: '<div><slot /></div>' },
    DialogHeader: { template: '<div><slot /></div>' },
    DialogTitle: { template: '<h2><slot /></h2>' },
    DialogDescription: { template: '<p><slot /></p>' },
    DialogFooter: { template: '<div><slot /></div>' },
    Format8601: { template: '<span />', props: ['date'] }
}

function orderState(overrides: Partial<OrderRefundState> = {}): OrderRefundState {
    return {
        cart_id: 'cart-1', paid: true, paid_total: 4687, paid_subtotal: 4300, sales_tax: 387,
        refunded_total: 0, refundable: 4687, refund_state: null, service_running: true, can_restock: true,
        items: [
            { cart_item_id: 'pizza', title: 'Margherita', qty: 2, refunded_qty: 0, refundable_qty: 2, unit_amount: 2000, is_pizza: true, restocked_qty: 0 },
            { cart_item_id: 'drink', title: 'Lemonade', qty: 1, refunded_qty: 0, refundable_qty: 1, unit_amount: 300, is_pizza: false, restocked_qty: 0 }
        ],
        refunds: [],
        ...overrides
    }
}

async function mountSection(state = orderState()) {
    read.mockResolvedValue({ data: state })
    const wrapper = mount(RefundsSection, { props: { cartId: 'cart-1' }, global: { plugins: [i18n(), createPinia()], stubs } })
    await flushPromises()
    return wrapper
}

async function openDialog(wrapper: VueWrapper) {
    await wrapper.get('[data-test="open-refund"]').trigger('click')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
}

const lastCreate = () => create.mock.calls.at(-1)![0]

describe('RefundsSection', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        read.mockReset()
        preview.mockReset().mockResolvedValue({ data: { amount: 4687, tax: 387, pre_tax: 4300, refundable_after: 0, restockable_pizzas: 2 } })
        create.mockReset().mockResolvedValue({ data: { id: 'r1', restock_applied: true, refundable: 0 } })
    })
    afterEach(() => vi.useRealTimers())

    it('shows what was paid, refunded and is still refundable, and each refund', async () => {
        const wrapper = await mountSection(orderState({
            refunded_total: 2180, refundable: 2507, refund_state: 'partial',
            refunds: [{ id: 'r0', kind: 'items', source: 'admin', amount: 2180, tax: 180, status: 'succeeded', reason: 'Burnt', restocked: true,
                created_by_email: 'owner@example.com', created_at: '2026-12-13T01:00:00Z', email_status: 'sent', stripe_refund_id: 're_1',
                items: [{ cart_item_id: 'pizza', title: 'Margherita', qty: 1, amount: 2000, tax: 180 }] }]
        }))

        expect(wrapper.get('[data-test="paid-total"]').text()).toBe('$46.87')
        expect(wrapper.get('[data-test="refunded-total"]').text()).toBe('$21.80')
        expect(wrapper.get('[data-test="refundable"]').text()).toBe('$25.07')
        const row = wrapper.get('[data-test="refund-row"]')
        expect(row.text()).toContain('1 × Margherita')
        expect(row.text()).toContain('Returned to stock')
        expect(row.text()).toContain('owner@example.com')
        expect(row.text()).toContain('Burnt')
    })

    it('can\'t start a refund when nothing is left to refund', async () => {
        const wrapper = await mountSection(orderState({ refundable: 0, refunded_total: 4687, refund_state: 'full' }))
        expect(wrapper.get('[data-test="open-refund"]').attributes('disabled')).toBeDefined()
    })

    describe('full refund (US1)', () => {
        it('shows the server\'s amount, offers the restock box, and sends one refund', async () => {
            const wrapper = await mountSection()
            await openDialog(wrapper)

            expect(preview).toHaveBeenCalledWith({ kind: 'full', id: 'cart-1' })
            expect(wrapper.get('[data-test="refund-preview"]').text()).toContain('$46.87')
            expect(wrapper.find('[data-test="restock"]').exists()).toBe(true)

            await wrapper.get('[data-test="confirm-refund"]').trigger('click')
            await wrapper.get('[data-test="confirm-refund"]').trigger('click')
            await flushPromises()

            expect(create).toHaveBeenCalledTimes(1)
            expect(lastCreate()).toMatchObject({ id: 'cart-1', kind: 'full', restock: false })
            expect(lastCreate().request_id).toMatch(/^[0-9a-f-]{36}$/)
            expect(wrapper.emitted('refunded')).toHaveLength(1)
        })

        it('hides the restock box once the service is over', async () => {
            const wrapper = await mountSection(orderState({ service_running: false, can_restock: false }))
            await openDialog(wrapper)

            expect(wrapper.find('[data-test="restock"]').exists()).toBe(false)
        })

        it('shows the server\'s reason when the refund is refused', async () => {
            create.mockRejectedValueOnce(Object.assign(new Error('x'), { response: { data: { message: 'Stripe couldn\'t make this refund: card expired', data: { code: 'stripe_refund_failed' } } } }))
            const wrapper = await mountSection()
            await openDialog(wrapper)

            await wrapper.get('[data-test="confirm-refund"]').trigger('click')
            await flushPromises()

            expect(wrapper.get('[data-test="refund-error"]').text()).toContain('card expired')
            expect(wrapper.emitted('refunded')).toBeUndefined()
        })
    })

    describe('refund some items (US2)', () => {
        it('picks quantities within what is refundable and previews them', async () => {
            preview.mockResolvedValue({ data: { amount: 2180, tax: 180, pre_tax: 2000, refundable_after: 2507, restockable_pizzas: 1 } })
            const wrapper = await mountSection(orderState({
                items: [
                    { cart_item_id: 'pizza', title: 'Margherita', qty: 2, refunded_qty: 1, refundable_qty: 1, unit_amount: 2000, is_pizza: true, restocked_qty: 0 },
                    { cart_item_id: 'drink', title: 'Lemonade', qty: 1, refunded_qty: 0, refundable_qty: 1, unit_amount: 300, is_pizza: false, restocked_qty: 0 }
                ]
            }))
            await openDialog(wrapper)
            await wrapper.get('[data-tab="items"]').trigger('click')
            await flushPromises()

            const pizza = wrapper.get('[data-item="pizza"]')
            expect(wrapper.get('[data-test="confirm-refund"]').attributes('disabled')).toBeDefined()

            await pizza.get('[data-test="plus"]').trigger('click')
            await pizza.get('[data-test="plus"]').trigger('click')
            expect(pizza.get('[data-test="qty"]').text()).toBe('1')
            expect(pizza.get('[data-test="plus"]').attributes('disabled')).toBeDefined()

            await vi.advanceTimersByTimeAsync(300)
            await flushPromises()
            expect(preview).toHaveBeenLastCalledWith({ kind: 'items', items: [{ cart_item_id: 'pizza', qty: 1 }], id: 'cart-1' })
            expect(wrapper.find('[data-test="restock"]').exists()).toBe(true)

            await wrapper.get('[data-test="confirm-refund"]').trigger('click')
            await flushPromises()
            expect(lastCreate()).toMatchObject({ kind: 'items', items: [{ cart_item_id: 'pizza', qty: 1 }] })
        })

        it('offers no restock box when only drinks are picked', async () => {
            const wrapper = await mountSection()
            await openDialog(wrapper)
            await wrapper.get('[data-tab="items"]').trigger('click')
            await wrapper.get('[data-item="drink"] [data-test="plus"]').trigger('click')
            await flushPromises()

            expect(wrapper.find('[data-test="restock"]').exists()).toBe(false)
        })
    })

    describe('custom amount (US3)', () => {
        it('needs an amount within what is left and a reason, and never offers restock', async () => {
            preview.mockResolvedValue({ data: { amount: 500, tax: 41, pre_tax: 459, refundable_after: 4187, restockable_pizzas: 0 } })
            const wrapper = await mountSection()
            await openDialog(wrapper)
            await wrapper.get('[data-tab="custom"]').trigger('click')
            await flushPromises()

            expect(wrapper.find('[data-test="restock"]').exists()).toBe(false)

            const amount = wrapper.get('[data-test="custom-amount"] input')
            await amount.setValue('60.00')
            await amount.trigger('input')   // MoneyInput converts on input, after its text has updated
            await flushPromises()
            expect(wrapper.find('[data-test="custom-too-much"]').exists()).toBe(true)

            await amount.setValue('5.00')
            await amount.trigger('input')
            await vi.advanceTimersByTimeAsync(300)
            await flushPromises()
            expect(wrapper.get('[data-test="confirm-refund"]').attributes('disabled')).toBeDefined()   // no reason yet

            await wrapper.get('[data-test="reason"]').setValue('Late')
            await wrapper.get('[data-test="confirm-refund"]').trigger('click')
            await flushPromises()
            expect(lastCreate()).toMatchObject({ kind: 'custom', amount: 500, reason: 'Late', restock: false })
        })
    })
})
