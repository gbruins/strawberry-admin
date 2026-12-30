import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { CalendarDate } from '@internationalized/date'
import DateTimePicker from '../DateTimePicker.vue'

vi.mock('@/stores/app', () => ({ useAppStore: () => ({ timezone: 'America/Los_Angeles' }) }))

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} }, missingWarn: false, fallbackWarn: false })
const slot = { template: '<div><slot /></div>' }

function pickDate(props: { defaultTime?: string; modelValue?: string }) {
    const wrapper = mount(DateTimePicker, {
        props,
        global: {
            plugins: [i18n],
            stubs: {
                Popover: slot,
                PopoverTrigger: slot,
                PopoverContent: slot,
                Calendar: { name: 'Calendar', emits: ['update:modelValue'], template: '<div />' }
            }
        }
    })
    wrapper.findComponent({ name: 'Calendar' }).vm.$emit('update:modelValue', new CalendarDate(2026, 12, 29))
    return wrapper.emitted('update:modelValue')?.[0]?.[0]
}

describe('DateTimePicker default time', () => {
    it('uses defaultTime, in the tenant timezone, when a date is first picked', () => {
        expect(pickDate({ defaultTime: '17:00' })).toBe('2026-12-30T01:00:00.000Z')
    })

    it('falls back to midnight', () => {
        expect(pickDate({})).toBe('2026-12-29T08:00:00.000Z')
    })

    it('keeps the time of an existing value', () => {
        expect(pickDate({ defaultTime: '17:00', modelValue: '2026-12-28T03:30:00.000Z' })).toBe('2026-12-30T03:30:00.000Z')
    })
})
