import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import useApi from '@/composables/useApi';
import { DASHBOARD_RANGES, type DashboardRangeKey, type DashboardReport } from '@/types/report';

const DEFAULT_RANGE: DashboardRangeKey = '30d';

export function parseRange(value: unknown): DashboardRangeKey {
    return DASHBOARD_RANGES.includes(value as DashboardRangeKey) ? (value as DashboardRangeKey) : DEFAULT_RANGE;
}

/**
 * The dashboard's report for the selected range (specs/007-admin-dashboard). The range lives in
 * the URL (`?range=`), so a reload or a shared link keeps it. Loads on mount and on every range
 * change; a slower, older response never overwrites a newer one.
 */
export default function useDashboardReport() {
    const route = useRoute();
    const router = useRouter();
    const $api = useApi('report.dashboard');

    const range = computed<DashboardRangeKey>({
        get: () => parseRange(route.query.range),
        set: (value) => {
            router.replace({ query: { ...route.query, range: value } });
        }
    });

    const report = shallowRef<DashboardReport | null>(null);
    const error = ref<unknown>(null);
    let latest = 0;

    async function load() {
        const requestId = ++latest;
        error.value = null;

        const body = await $api.tryCatch(
            () => $api.run(range.value),
            (err) => {
                if (requestId === latest) {
                    error.value = err;
                }
            }
        );

        if (requestId === latest && body) {
            report.value = body.data as DashboardReport;
        }
    }

    watch(range, load, { immediate: true });

    return {
        range,
        report,
        isLoading: $api.isLoading,
        error,
        retry: load
    };
}
