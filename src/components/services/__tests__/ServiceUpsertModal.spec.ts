import { describe, it, expect, vi } from 'vitest'
import { reactive, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import ServiceUpsertModal from '../ServiceUpsertModal.vue'

const { state } = vi.hoisted(() => ({ state: {} as { form: Record<string, unknown> } }))

vi.mock('@/stores/app', () => ({ useAppStore: () => ({ timezone: 'America/Los_Angeles' }) }))
vi.mock('@/composables/useLookups', () => ({ useMenus: () => ({ items: { value: [] } }) }))
vi.mock('@/composables/useUpsertForm', () => ({
    default: ({ defaults }: { defaults: () => Record<string, unknown> }) => {
        state.form = reactive(defaults())
        return reactive({ form: state.form, open: true, isEdit: false, isBusy: false, v$: {}, submit: vi.fn(), show: vi.fn() })
    }
}))

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} }, missingWarn: false, fallbackWarn: false })

async function endAfterPicking(start: string, end: string | null = null) {
    mount(ServiceUpsertModal, { shallow: true, global: { plugins: [i18n] } })
    state.form.end_at = end
    state.form.start_at = start
    await nextTick()
    return state.form.end_at
}

describe('ServiceUpsertModal proposed end', () => {
    it('is 8pm on the start day in the tenant timezone', async () => {
        expect(await endAfterPicking('2026-12-30T01:00:00.000Z')).toBe('2026-12-30T04:00:00.000Z')
    })

    it('is an hour after a start at or past 8pm', async () => {
        expect(await endAfterPicking('2026-12-30T04:00:00.000Z')).toBe('2026-12-30T05:00:00.000Z')
    })

    it('leaves a later end alone', async () => {
        expect(await endAfterPicking('2026-12-30T01:00:00.000Z', '2026-12-30T06:00:00.000Z')).toBe('2026-12-30T06:00:00.000Z')
    })
})
