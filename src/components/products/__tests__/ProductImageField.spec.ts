import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import ProductImageField, { type ProductImageChange } from '../ProductImageField.vue'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} }, missingWarn: false, fallbackWarn: false })

function fileOf(name: string, type: string, size = 1024) {
    const file = new File(['x'], name, { type })
    Object.defineProperty(file, 'size', { value: size })
    return file
}

function mountField(currentUrl: string | null = null) {
    const updates: ProductImageChange[] = []
    const wrapper = mount(ProductImageField, {
        props: {
            modelValue: { file: null, remove: false },
            currentUrl,
            'onUpdate:modelValue': (value: ProductImageChange) => {
                updates.push(value)
                wrapper.setProps({ modelValue: value })
            }
        },
        global: { plugins: [i18n], stubs: { Button: { template: '<button type="button"><slot /></button>' } } }
    })
    return { wrapper, updates }
}

async function pick(wrapper: ReturnType<typeof mountField>['wrapper'], file: File) {
    const input = wrapper.get('[data-test="image-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
}

describe('ProductImageField', () => {
    let created = 0

    beforeEach(() => {
        created = 0
        URL.createObjectURL = vi.fn(() => `blob:preview-${++created}`)
        URL.revokeObjectURL = vi.fn()
    })

    afterEach(() => vi.restoreAllMocks())

    it('shows the current picture when nothing is picked', () => {
        const { wrapper } = mountField('https://cdn.test/pie-card.webp')

        expect(wrapper.get('[data-test="image-preview"]').attributes('src')).toBe('https://cdn.test/pie-card.webp')
        expect(wrapper.text()).toContain('Replace picture')
    })

    it('previews a picked JPEG and emits it as the pending change', async () => {
        const { wrapper, updates } = mountField()
        const file = fileOf('pie.jpg', 'image/jpeg')

        await pick(wrapper, file)

        expect(updates).toEqual([{ file, remove: false }])
        expect(wrapper.get('[data-test="image-preview"]').attributes('src')).toBe('blob:preview-1')
    })

    it.each([
        ['a PDF', fileOf('menu.pdf', 'application/pdf'), 'Use a JPEG, PNG or WebP picture'],
        ['a HEIC', fileOf('IMG_0001.heic', 'image/heic'), 'Use a JPEG, PNG or WebP picture'],
        ['a picture over 10 MB', fileOf('huge.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1), 'Pictures can be up to 10 MB']
    ])('rejects %s without emitting', async (_label, file, message) => {
        const { wrapper, updates } = mountField()

        await pick(wrapper, file)

        expect(updates).toEqual([])
        expect(wrapper.get('[data-test="image-error"]').text()).toBe(message)
        expect(wrapper.find('[data-test="image-preview"]').exists()).toBe(false)
    })

    it('revokes the old preview on a new pick and on unmount', async () => {
        const { wrapper } = mountField()

        await pick(wrapper, fileOf('one.jpg', 'image/jpeg'))
        await pick(wrapper, fileOf('two.png', 'image/png'))
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1')

        wrapper.unmount()
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-2')
    })

    // US2
    it('Remove marks the saved picture for removal and shows the empty state', async () => {
        const { wrapper, updates } = mountField('https://cdn.test/pie-card.webp')

        await wrapper.get('[data-test="image-remove"]').trigger('click')

        expect(updates).toEqual([{ file: null, remove: true }])
        expect(wrapper.find('[data-test="image-preview"]').exists()).toBe(false)
        expect(wrapper.find('[data-test="image-remove"]').exists()).toBe(false)
        expect(wrapper.text()).toContain('Choose picture')
    })

    it('Remove on a just-picked file (no saved picture) only drops the file', async () => {
        const { wrapper, updates } = mountField()

        await pick(wrapper, fileOf('pie.jpg', 'image/jpeg'))
        await wrapper.get('[data-test="image-remove"]').trigger('click')

        expect(updates.at(-1)).toEqual({ file: null, remove: false })
        expect(wrapper.find('[data-test="image-preview"]').exists()).toBe(false)
    })

    it('picking a new file after Remove clears the removal', async () => {
        const { wrapper, updates } = mountField('https://cdn.test/pie-card.webp')
        const file = fileOf('new.jpg', 'image/jpeg')

        await wrapper.get('[data-test="image-remove"]').trigger('click')
        await pick(wrapper, file)

        expect(updates.at(-1)).toEqual({ file, remove: false })
    })
})
