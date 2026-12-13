// Display helpers for the dashboard (specs/007-admin-dashboard, research R10). The server sends
// raw numbers; these only decide how a change or a ratio reads, so no money math lives here.

export type DeltaKind = 'up' | 'down' | 'same' | 'new' | 'none';

export interface Delta {
    kind: DeltaKind;
    /** Relative change (0.12 = +12%), or null when it can't be expressed as a percentage. */
    ratio: number | null;
}

/**
 * How `current` compares with `previous`. `none` when there is nothing to compare with (the
 * "All time" range, or a figure missing on either side); `new` when the previous period had
 * zero, so no percentage (and never Infinity) is shown.
 */
export function delta(current: number | null | undefined, previous: number | null | undefined): Delta {
    if (current == null || previous == null) {
        return { kind: 'none', ratio: null };
    }

    if (previous === 0) {
        return current === 0 ? { kind: 'same', ratio: 0 } : { kind: 'new', ratio: null };
    }

    const ratio = (current - previous) / previous;

    if (ratio === 0) {
        return { kind: 'same', ratio: 0 };
    }

    return { kind: ratio > 0 ? 'up' : 'down', ratio };
}

/**
 * Change between two 0–1 ratios in percentage points (0.9 vs 0.84 → +0.06, shown "+6 pts"),
 * which reads better than a relative change of a percentage. `none` when either side is missing.
 */
export function pointsDelta(current: number | null | undefined, previous: number | null | undefined): Delta {
    if (current == null || previous == null) {
        return { kind: 'none', ratio: null };
    }

    const diff = current - previous;

    if (Math.round(diff * 100) === 0) {
        return { kind: 'same', ratio: 0 };
    }

    return { kind: diff > 0 ? 'up' : 'down', ratio: diff };
}

/** A 0–1 ratio as a whole percent ("90%"), or "—" when there is no ratio. */
export function formatRatio(ratio: number | null | undefined): string {
    if (ratio == null || !Number.isFinite(ratio)) {
        return '—';
    }

    return `${Math.round(ratio * 100)}%`;
}

/** Seconds as a stopwatch time: `38:12`, or `1:02:40` past an hour. */
export function formatDuration(totalSeconds: number): string {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(s / 3600);
    const minutes = Math.floor((s % 3600) / 60);
    const seconds = s % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

export function centsToDollars(cents: number): number {
    return cents / 100;
}

/** `part / whole` as a 0–1 ratio, or null when `whole` is 0. */
export function share(part: number, whole: number): number | null {
    return whole > 0 ? part / whole : null;
}
