import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { ref } from 'vue'
import ProductUpsertModal from '../ProductUpsertModal.vue'

// The picture change is saved after the product: upload a new file, remove the old picture, or
// do nothing when the dialog is closed without saving (selloutPizza/specs/006-product-images US2)
const runs: Record<string, ReturnType<typeof vi.fn>> = {}

vi.mock('@/composables/useApi', () => ({
    default: (endpoint: string) => {
        runs[endpoint] ??= vi.fn()
        return { isLoading: { value: false }, run: runs[endpoint], tryCatch: (f: () => Promise<unknown>) => f() }
    }
}))

vi.mock('@/composables/useToast', () => ({
    default: () => ({ successToast: vi.fn(), warningToast: vi.fn(), errorToast: vi.fn() })
}))

vi.mock('@/composables/useLookups', () => ({
    useProducts: () => ({ refresh: vi.fn() }),
    useProductTypes: () => ({ items: ref([{ value: 1, name: 'Pizza', built_in: true }]) })
}))

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} }, missingWarn: false, fallbackWarn: false })

const PRODUCT = { id: 'p1', title: 'Margherita', product_type: 1, base_price: 2200, published: true, image: 'https://cdn.test/m-card.webp' }

const stubs = {
    FormDialog: {
        props: ['open'],
        emits: ['submit', 'update:open'],
        template: '<form v-if="open" @submit.prevent="$emit(\'submit\')"><slot /><button data-test="cancel" type="button" @click="$emit(\'update:open\', false)" /></form>'
    },
    FormField: { template: '<div><slot /></div>' },
    Input: { template: '<input />' },
    Label: { template: '<label><slot /></label>' },
    Checkbox: { template: '<input type="checkbox" />' },
    MoneyInput: { template: '<input />' },
    ProductTypeSelect: { template: '<select />' },
    StripeTaxCodeSelect: { template: '<select />' },
    // Lets a test set the pending picture change directly
    ProductImageField: {
        props: ['modelValue', 'currentUrl'],
        emits: ['update:modelValue'],
        template: '<div data-test="image-field" />'
    }
}

async function openForEdit() {
    runs['product.read']!.mockResolvedValue({ data: PRODUCT })
    runs['product.update']!.mockResolvedValue({ data: PRODUCT })

    const wrapper = mount(ProductUpsertModal, { global: { plugins: [i18n], stubs } })
    ;(wrapper.vm as unknown as { show: (id: string) => void }).show('p1')
    await flushPromises()
    return wrapper
}

function setImageChange(wrapper: Awaited<ReturnType<typeof openForEdit>>, change: { file: File | null, remove: boolean }) {
    wrapper.getComponent(stubs.ProductImageField).vm.$emit('update:modelValue', change)
}

describe('ProductUpsertModal picture changes', () => {
    beforeEach(() => {
        for (const endpoint of ['product.read', 'product.update', 'product.create', 'product.uploadImage', 'product.removeImage']) {
            runs[endpoint] ??= vi.fn()
            runs[endpoint]!.mockReset()
        }
    })

    it('removes the saved picture after the product saves', async () => {
        const wrapper = await openForEdit()
        setImageChange(wrapper, { file: null, remove: true })

        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(runs['product.update']).toHaveBeenCalled()
        expect(runs['product.removeImage']).toHaveBeenCalledWith('p1')
        expect(runs['product.uploadImage']).not.toHaveBeenCalled()
        expect(wrapper.find('form').exists()).toBe(false)
    })

    it('uploads a newly picked picture after the product saves', async () => {
        const wrapper = await openForEdit()
        const file = new File(['x'], 'pie.jpg', { type: 'image/jpeg' })
        setImageChange(wrapper, { file, remove: false })

        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(runs['product.uploadImage']).toHaveBeenCalledWith('p1', file)
        expect(runs['product.removeImage']).not.toHaveBeenCalled()
    })

    it('keeps the dialog open when removing fails', async () => {
        const wrapper = await openForEdit()
        runs['product.removeImage']!.mockRejectedValue(new Error('network'))
        setImageChange(wrapper, { file: null, remove: true })

        await wrapper.get('form').trigger('submit')
        await flushPromises()

        expect(wrapper.find('form').exists()).toBe(true)
    })

    it('closing without saving calls neither picture endpoint, and the next open starts clean', async () => {
        const wrapper = await openForEdit()
        setImageChange(wrapper, { file: new File(['x'], 'pie.jpg', { type: 'image/jpeg' }), remove: false })

        await wrapper.get('[data-test="cancel"]').trigger('click')
        ;(wrapper.vm as unknown as { show: (id: string) => void }).show('p1')
        await flushPromises()

        expect(wrapper.getComponent(stubs.ProductImageField).props('modelValue')).toEqual({ file: null, remove: false })
        expect(runs['product.uploadImage']).not.toHaveBeenCalled()
        expect(runs['product.removeImage']).not.toHaveBeenCalled()
    })
})
