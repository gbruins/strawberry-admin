import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { i18n } from '@/plugins/i18n'
import CartsPage from '../CartsPage.vue'

const cartSearch = vi.fn()
const serviceRead = vi.fn()

vi.mock('@/composables/useApi', () => ({
    default: (endpoint: string) => {
        const byEndpoint: Record<string, unknown> = { 'cart.search': cartSearch, 'cart.delete': vi.fn(), 'service.read': serviceRead }
        return { isLoading: { value: false }, run: byEndpoint[endpoint], tryCatch: (f: () => Promise<unknown>) => f() }
    }
}))

const SERVICE = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'

const stubs = {
    PageTitle: { template: '<div><slot /></div>' },
    Table: { template: '<table><slot /></table>' },
    TableHeader: { template: '<thead><slot /></thead>' },
    TableBody: { template: '<tbody><slot /></tbody>' },
    TableRow: { template: '<tr><slot /></tr>' },
    TableHead: { template: '<th><slot /></th>' },
    TableCell: { template: '<td><slot /></td>' },
    SortableTableHead: { template: '<th><slot /></th>' },
    Overlay: { template: '<div><slot /></div>' },
    DataPagination: { template: '<div></div>' },
    Format8601: { template: '<span data-test="date">{{ date }}</span>', props: ['date'] },
    AddressDisplay: { template: '<span />' },
    SearchableSelect: { template: '<div />' },
    RowActions: { template: '<div />' }
}

async function mountAt(path: string) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/carts', name: 'carts', component: CartsPage },
            { path: '/cart/:id', name: 'cart', component: { template: '<div />' } }
        ]
    })
    router.push(path)
    await router.isReady()

    const wrapper = mount(CartsPage, { global: { plugins: [i18n(), router], stubs } })
    await flushPromises()

    return { wrapper, router }
}

const lastSearchParams = () => cartSearch.mock.calls.at(-1)![0]

describe('CartsPage service drill-down', () => {
    beforeEach(() => {
        cartSearch.mockReset()
        serviceRead.mockReset()
        cartSearch.mockResolvedValue({ data: [], pagination: { total: 0 } })
        serviceRead.mockResolvedValue({ data: { id: SERVICE, start_at: '2026-12-05T01:00:00.000Z' } })
    })

    it('lists only that service\'s paid orders and shows a filter chip', async () => {
        const { wrapper } = await mountAt(`/carts?service_id=${SERVICE}`)

        expect(lastSearchParams()).toMatchObject({ service_id: SERVICE, closed_at: '{"is_null":false}' })
        expect(serviceRead).toHaveBeenCalledWith(SERVICE)
        expect(wrapper.get('[data-test="service-filter"]').text()).toContain('2026-12-05T01:00:00.000Z')
    })

    it('clears the filter and refetches when the chip is removed', async () => {
        const { wrapper, router } = await mountAt(`/carts?service_id=${SERVICE}`)

        await wrapper.get('[data-test="clear-service-filter"]').trigger('click')
        await flushPromises()

        expect(router.currentRoute.value.query.service_id).toBeUndefined()
        expect(lastSearchParams().service_id).toBeUndefined()
        expect(wrapper.find('[data-test="service-filter"]').exists()).toBe(false)
    })

    it('behaves as before without the query, and ignores a malformed id', async () => {
        await mountAt('/carts')
        expect(lastSearchParams()).not.toHaveProperty('service_id')
        expect(lastSearchParams().closed_at).toBe('{"is_null":false}')

        const { wrapper } = await mountAt('/carts?service_id=not-a-uuid')
        expect(lastSearchParams()).not.toHaveProperty('service_id')
        expect(wrapper.find('[data-test="service-filter"]').exists()).toBe(false)
    })
})
