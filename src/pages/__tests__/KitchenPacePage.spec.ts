import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { i18n as makeI18n } from '@/plugins/i18n'
import KitchenPacePage from '../KitchenPacePage.vue'

const get = vi.fn()
const update = vi.fn()

vi.mock('@/composables/useApi', () => ({
    default: (endpoint: string) => ({
        isLoading: { value: false },
        run: endpoint === 'tenant.get' ? get : update,
        tryCatch: (f: () => Promise<unknown>) => f()
    })
}))

vi.mock('@/composables/useToast', () => ({
    default: () => ({ successToast: vi.fn(), errorToast: vi.fn(), addToast: vi.fn() })
}))

const i18n = makeI18n()

const stubs = {
    PageTitle: { template: '<div><slot /></div>' },
    Overlay: { template: '<div><slot /></div>' }
}

const mountPage = () => mount(KitchenPacePage, { global: { plugins: [i18n], stubs } })

describe('KitchenPacePage', () => {
    beforeEach(() => {
        get.mockReset()
        update.mockReset()
    })

    it('loads the saved pace and shows a worked example', async () => {
        get.mockResolvedValue({ data: { minutes_per_batch: 5, oven_capacity: 3 } })

        const page = mountPage()
        await flushPromises()

        expect((page.get('#kitchen-pace-minutes').element as HTMLInputElement).value).toBe('5')
        // 8 ahead + 1 = 9 pizzas, 3 per bake = 3 bakes of 5 min
        expect(page.get('[data-test="pace-example"]').text()).toContain('about 15 min')
    })

    it('saves the values as numbers', async () => {
        get.mockResolvedValue({ data: { minutes_per_batch: 6, oven_capacity: 1 } })

        const page = mountPage()
        await flushPromises()
        await page.get('#kitchen-pace-capacity').setValue('2')
        await page.get('form').trigger('submit')
        await flushPromises()

        expect(update).toHaveBeenCalledWith({ minutes_per_batch: 6, oven_capacity: 2 })
    })
})
