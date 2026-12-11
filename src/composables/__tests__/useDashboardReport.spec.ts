import { describe, it, expect, vi, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import useDashboardReport, { parseRange } from '../useDashboardReport'

const run = vi.fn()

// Mirrors the real useApi: tryCatch never rejects, it calls onError and resolves undefined
vi.mock('@/composables/useApi', () => ({
    default: () => ({
        isLoading: { value: false },
        run,
        tryCatch: async (fn: () => Promise<unknown>, onError?: (e: unknown) => void) => {
            try {
                return await fn()
            }
            catch (e) {
                onError?.(e)
                return undefined
            }
        }
    })
}))

const report = (key: string) => ({ data: { range: { key } } })

async function setup(path = '/') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'dashboard', component: { template: '<div />' } }] })
    router.push(path)
    await router.isReady()

    let api!: ReturnType<typeof useDashboardReport>
    const Host = defineComponent({ setup() { api = useDashboardReport(); return () => h('div') } })
    mount(Host, { global: { plugins: [router] } })
    await flushPromises()

    return { api, router }
}

describe('parseRange', () => {
    it('accepts the three ranges and falls back to 30 days', () => {
        expect(parseRange('90d')).toBe('90d')
        expect(parseRange('all')).toBe('all')
        expect(parseRange('7d')).toBe('30d')
        expect(parseRange(undefined)).toBe('30d')
    })
})

describe('useDashboardReport', () => {
    beforeEach(() => {
        run.mockReset()
        run.mockImplementation(async (range: string) => report(range))
    })

    it('loads the last 30 days by default', async () => {
        const { api } = await setup()

        expect(run).toHaveBeenCalledWith('30d')
        expect(api.range.value).toBe('30d')
        expect(api.report.value?.range.key).toBe('30d')
    })

    it('reads the range from the URL, ignoring an invalid one', async () => {
        expect((await setup('/?range=all')).api.range.value).toBe('all')
        expect((await setup('/?range=bogus')).api.range.value).toBe('30d')
    })

    it('puts a new range in the URL and loads it', async () => {
        const { api, router } = await setup()

        api.range.value = '90d'
        await flushPromises()

        expect(router.currentRoute.value.query.range).toBe('90d')
        expect(run).toHaveBeenLastCalledWith('90d')
        expect(api.report.value?.range.key).toBe('90d')
    })

    it('shows an error, then recovers on retry', async () => {
        run.mockRejectedValueOnce(new Error('offline'))
        const { api } = await setup()

        expect(api.error.value).toBeInstanceOf(Error)
        expect(api.report.value).toBeNull()

        await api.retry()

        expect(api.error.value).toBeNull()
        expect(api.report.value?.range.key).toBe('30d')
    })

    it('never lets a slower, older response replace a newer one', async () => {
        let releaseFirst!: (v: unknown) => void
        run.mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = resolve }))
        const { api } = await setup()

        api.range.value = 'all'
        await flushPromises()
        releaseFirst(report('30d'))
        await flushPromises()

        expect(api.report.value?.range.key).toBe('all')
    })
})
