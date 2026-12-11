import { describe, it, expect } from 'vitest'
import { delta, pointsDelta, formatRatio, formatDuration, centsToDollars, share } from '../dashboard'

describe('delta', () => {
    it('reports a rise or fall as a relative change', () => {
        expect(delta(120, 100)).toEqual({ kind: 'up', ratio: 0.2 })
        expect(delta(75, 100)).toEqual({ kind: 'down', ratio: -0.25 })
    })

    it('is "same" when nothing changed, including zero against zero', () => {
        expect(delta(100, 100)).toEqual({ kind: 'same', ratio: 0 })
        expect(delta(0, 0)).toEqual({ kind: 'same', ratio: 0 })
    })

    it('is "new" (never Infinity) when the previous period had nothing', () => {
        expect(delta(5, 0)).toEqual({ kind: 'new', ratio: null })
    })

    it('is "none" when there is no previous period or a figure is missing', () => {
        expect(delta(5, null)).toEqual({ kind: 'none', ratio: null })
        expect(delta(null, 5)).toEqual({ kind: 'none', ratio: null })
        expect(delta(undefined, undefined)).toEqual({ kind: 'none', ratio: null })
    })
})

describe('formatRatio', () => {
    it('shows a whole percent', () => {
        expect(formatRatio(0.903)).toBe('90%')
        expect(formatRatio(1)).toBe('100%')
        expect(formatRatio(0)).toBe('0%')
    })

    it('shows a dash rather than NaN when there is no ratio', () => {
        expect(formatRatio(null)).toBe('—')
        expect(formatRatio(undefined)).toBe('—')
        expect(formatRatio(Number.NaN)).toBe('—')
    })
})

describe('formatDuration', () => {
    it('reads like a stopwatch', () => {
        expect(formatDuration(0)).toBe('0:00')
        expect(formatDuration(1834)).toBe('30:34')
        expect(formatDuration(3760)).toBe('1:02:40')
        expect(formatDuration(-5)).toBe('0:00')
    })
})

describe('centsToDollars and share', () => {
    it('converts cents and guards a zero denominator', () => {
        expect(centsToDollars(412300)).toBe(4123)
        expect(share(44, 151)).toBeCloseTo(0.2914, 3)
        expect(share(3, 0)).toBeNull()
    })
})

describe('pointsDelta', () => {
    it('compares two ratios in percentage points', () => {
        expect(pointsDelta(0.9, 0.84).kind).toBe('up')
        expect(pointsDelta(0.9, 0.84).ratio).toBeCloseTo(0.06, 6)
        expect(pointsDelta(0.5, 0.75)).toEqual({ kind: 'down', ratio: -0.25 })
        expect(pointsDelta(0.9, 0.902)).toEqual({ kind: 'same', ratio: 0 })
    })

    it('is "none" when sell-through has no value on either side', () => {
        expect(pointsDelta(null, 0.5)).toEqual({ kind: 'none', ratio: null })
        expect(pointsDelta(0.5, null)).toEqual({ kind: 'none', ratio: null })
    })
})
