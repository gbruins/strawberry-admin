<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from '@lucide/vue';
import { Card, CardContent } from '@/components/ui/card';
import type { Delta } from '@/utils/dashboard';

// One headline figure and how it compares with the previous period of the same length

const props = defineProps<{
    label: string;
    /** Already formatted (money, count or percent) by the page. */
    value: string;
    delta: Delta;
    /** A secondary line, e.g. the sales tax beside pre-tax revenue. */
    hint?: string;
    /** The delta is in percentage points (from pointsDelta), not a relative change. */
    points?: boolean;
}>();

const { t } = useI18n();

const change = computed(() => {
    const { kind, ratio } = props.delta;

    if (kind === 'none') return null;
    if (kind === 'new') return { icon: ArrowUpRightIcon, text: t('New') };
    if (kind === 'same') return { icon: MinusIcon, text: t('No change') };

    const amount = Math.round(Math.abs(ratio ?? 0) * 100);
    const percent = props.points ? t('{n} pt | {n} pts', { n: amount }, amount) : `${amount}%`;
    return { icon: kind === 'up' ? ArrowUpRightIcon : ArrowDownRightIcon, text: kind === 'up' ? `+${percent}` : `−${percent}` };
});
</script>

<template>
    <Card class="gap-0 py-4" data-test="kpi-card">
        <CardContent class="flex flex-col gap-1 px-4">
            <p class="text-sm text-muted-foreground">{{ label }}</p>
            <p class="text-2xl font-semibold tabular-nums" data-test="kpi-value">{{ value }}</p>
            <p v-if="change" class="text-xs text-muted-foreground" data-test="kpi-delta" :data-kind="delta.kind">
                <component :is="change.icon" class="mr-0.5 inline size-3.5 align-[-2px]" aria-hidden="true" />
                <span class="whitespace-nowrap">{{ change.text }}</span> {{ t('vs previous period') }}
            </p>
            <p v-if="hint" class="text-xs text-muted-foreground" data-test="kpi-hint">{{ hint }}</p>
        </CardContent>
    </Card>
</template>
