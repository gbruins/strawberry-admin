import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import useRefund from '../useRefund'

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

function setup(cartId = 'cart-1') {
    let api!: ReturnType<typeof useRefund>
    mount(defineComponent({ setup() { api = useRefund(() => cartId); return () => h('div') } }))
    return api
}

const httpError = (code: string, message: string) => Object.assign(new Error(message), { response: { data: { message, data: { code } } } })

describe('useRefund', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        read.mockReset().mockResolvedValue({ data: { cart_id: 'cart-1', refundable: 4687 } })
        preview.mockReset()
        create.mockReset()
    })
    afterEach(() => vi.useRealTimers())

    it('loads the order\'s refund state', async () => {
        const api = setup()
        await api.load()

        expect(read).toHaveBeenCalledWith('cart-1')
        expect(api.state.value?.refundable).toBe(4687)
    })

    it('previews after a pause, keeping only the latest answer', async () => {
        let releaseFirst!: (v: unknown) => void
        preview.mockImplementationOnce(() => new Promise((r) => { releaseFirst = r }))
        preview.mockResolvedValueOnce({ data: { amount: 2180 } })
        const api = setup()

        api.requestPreview({ kind: 'items', items: [{ cart_item_id: 'a', qty: 1 }] })
        await vi.advanceTimersByTimeAsync(300)
        api.requestPreview({ kind: 'items', items: [{ cart_item_id: 'a', qty: 2 }] })
        await vi.advanceTimersByTimeAsync(300)
        releaseFirst({ data: { amount: 999 } })
        await flushPromises()

        expect(preview).toHaveBeenLastCalledWith({ kind: 'items', items: [{ cart_item_id: 'a', qty: 2 }], id: 'cart-1' })
        expect(api.preview.value?.amount).toBe(2180)
    })

    it('keeps the same request_id when a refund is retried, and a new one after reset', async () => {
        create.mockRejectedValueOnce(httpError('stripe_refund_failed', 'Card declined')).mockResolvedValue({ data: { id: 'r1' } })
        const api = setup()

        expect(await api.submit({ kind: 'full' })).toBeNull()
        expect(api.submitError.value).toEqual({ code: 'stripe_refund_failed', message: 'Card declined' })
        await api.submit({ kind: 'full' })

        const [first, second] = create.mock.calls.map((c) => c[0].request_id)
        expect(first).toBe(second)

        api.reset()
        await api.submit({ kind: 'full' })
        expect(create.mock.calls[2]![0].request_id).not.toBe(first)
    })

    it('sends one refund when Confirm is clicked twice quickly', async () => {
        let release!: (v: unknown) => void
        create.mockImplementation(() => new Promise((r) => { release = r }))
        const api = setup()

        const one = api.submit({ kind: 'full' })
        const two = api.submit({ kind: 'full' })
        release({ data: { id: 'r1' } })
        await Promise.all([one, two])

        expect(create).toHaveBeenCalledTimes(1)
    })

    it('reloads the order when another refund got there first', async () => {
        create.mockRejectedValue(httpError('exceeds_refundable', 'Too much'))
        const api = setup()

        await api.submit({ kind: 'full' })

        expect(read).toHaveBeenCalled()
    })
})
