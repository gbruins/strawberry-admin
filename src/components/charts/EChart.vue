<script setup lang="ts">
import { computed } from 'vue';
import VChart from 'vue-echarts';
import { use } from 'echarts/core';
import { BarChart, FunnelChart } from 'echarts/charts';
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

// The one place charts are set up (specs/007-admin-dashboard, research R1–R2). Registers only
// the chart types the admin uses, so the bundle stays small, and themes ECharts from the app's
// CSS tokens so axes and text match the rest of the admin. Charts pass an option built by a
// pure function in utils/dashboardCharts.ts and never touch ECharts directly.
use([SVGRenderer, BarChart, FunnelChart, GridComponent, TooltipComponent, LegendComponent, AriaComponent]);

const props = withDefaults(defineProps<{
    option: EChartsOption;
    /** Names the chart for screen readers (the wrapper's aria-label); ECharts' aria component describes its data. */
    label: string;
    height?: string;
}>(), { height: '280px' });

const emit = defineEmits<{
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    click: [params: any];
}>();

function token(name: string, fallback: string) {
    if (typeof document === 'undefined') {
        return fallback;
    }

    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

// Read once per chart: the admin has no live theme switch
const theme = (() => {
    const text = token('--foreground', '#0a0a0a');
    const muted = token('--muted-foreground', '#737373');
    const border = token('--border', '#e5e5e5');
    const axis = {
        axisLine: { lineStyle: { color: border } },
        axisTick: { show: false },
        axisLabel: { color: muted },
        splitLine: { lineStyle: { color: border } },
        nameTextStyle: { color: muted }
    };

    return {
        color: [token('--chart-revenue', '#2a78d6'), token('--chart-other', '#eb6834')],
        backgroundColor: 'transparent',
        // A real font list: ECharts measures label widths with it, and 'inherit' mis-measures
        textStyle: { color: text, fontFamily: typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily },
        legend: { textStyle: { color: muted } },
        tooltip: {
            backgroundColor: token('--popover', '#ffffff'),
            borderColor: border,
            textStyle: { color: token('--popover-foreground', text) }
        },
        categoryAxis: { ...axis, splitLine: { show: false } },
        valueAxis: { ...axis, axisLine: { show: false } }
    };
})();

const mergedOption = computed<EChartsOption>(() => ({
    aria: { enabled: true },
    ...props.option
}));
</script>

<template>
    <div :style="{ height }" class="w-full" role="figure" :aria-label="label">
        <VChart
            :option="mergedOption"
            :theme="theme"
            :init-options="{ renderer: 'svg' }"
            autoresize
            class="size-full"
            @click="emit('click', $event)"
        />
    </div>
</template>
