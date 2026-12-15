<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { XIcon } from '@lucide/vue';
import PageTitle from '@/components/layouts/PageTitle.vue';
import SearchFilterLayout from '@/components/layouts/SearchFilterLayout.vue';
import { TableHead, TableCell } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import ListTable from '@/components/ListTable.vue';
import SortableTableHead from '@/components/SortableTableHead.vue';
import RowActions from '@/components/RowActions.vue';
import SearchableSelect from '@/components/SearchableSelect.vue';
import Format8601 from '@/components/Format8601.vue';
import Money from '@/components/Money.vue';
import NumberDisplay from '@/components/NumberDisplay.vue';
import AddressDisplay from '@/components/AddressDisplay.vue';
import CartStatusBadge from '@/components/cart/CartStatusBadge.vue';
import useApi from '@/composables/useApi';
import useListPage from '@/composables/useListPage';
import { billingAddress } from '@/utils/address';
import type { Cart } from '@/types/cart';

const { t } = useI18n();

const filters = reactive({
    // true = closed (checked out), false = open, null = both
    isClosed: true as boolean | null
});

const statusOptions = [
    { label: t('Closed'), value: true },
    { label: t('Open'), value: false }
];

// Drill-down from the dashboard (specs/007-admin-dashboard, US5): `?service_id=` shows that
// service night's paid orders. The server's cart search already filters by service_id.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const route = useRoute();
const router = useRouter();
const serviceId = computed(() => {
    const value = route.query.service_id;
    return typeof value === 'string' && UUID.test(value) ? value : null;
});

const statusParams = () => filters.isClosed === null
    ? {}
    : { closed_at: JSON.stringify({ is_null: !filters.isClosed }) };

const list = useListPage<Cart>({
    search: 'cart.search',
    remove: 'cart.delete',
    defaultSort: { by: 'created_at', desc: true },
    params: () => serviceId.value
        ? { service_id: serviceId.value, closed_at: JSON.stringify({ is_null: false }) }
        : statusParams()
});

// The filter chip names the night by its start; the short id shows until that loads
const $serviceRead = useApi('service.read');
const serviceStart = ref<string | null>(null);

watch(serviceId, async (id, previous) => {
    serviceStart.value = null;

    if (previous !== undefined) {
        list.applyFilters();
    }

    if (id) {
        const body = await $serviceRead.tryCatch(() => $serviceRead.run(id));
        serviceStart.value = body?.data?.start_at ?? null;
    }
}, { immediate: true });

function clearServiceFilter() {
    const query = { ...route.query };
    delete query.service_id;
    router.replace({ query });
}
</script>

<template>
    <PageTitle>{{ t('Carts') }}</PageTitle>

    <div v-if="serviceId" class="mb-4 flex items-center gap-2" data-test="service-filter">
        <Badge variant="secondary" class="gap-1.5 py-1 pl-2.5 pr-1">
            <span>
                {{ t('Paid orders for service') }}
                <Format8601 v-if="serviceStart" :date="serviceStart" />
                <template v-else>{{ serviceId.slice(0, 8) }}</template>
            </span>
            <button type="button" class="rounded-sm p-0.5 hover:bg-muted" :aria-label="t('Clear service filter')" data-test="clear-service-filter" @click="clearServiceFilter">
                <XIcon class="size-3.5" aria-hidden="true" />
            </button>
        </Badge>
    </div>

    <SearchFilterLayout @apply="list.applyFilters">
        <template #filters>
            <div class="grid gap-1.5">
                <Label>{{ t('Cart status') }}</Label>
                <SearchableSelect v-model="filters.isClosed" :options="statusOptions" clearable />
            </div>
        </template>

        <ListTable :list="list" :columns="9">
            <template #head>
                <TableHead>{{ t('Pickup code') }}</TableHead>
                <SortableTableHead sort-key="created_at">{{ t('Created') }}</SortableTableHead>
                <TableHead>{{ t('Status') }}</TableHead>
                <TableHead class="text-right">{{ t('Grand total') }}</TableHead>
                <TableHead class="text-right">{{ t('Subtotal') }}</TableHead>
                <TableHead class="text-right">{{ t('Tax') }}</TableHead>
                <TableHead class="text-right">{{ t('# items') }}</TableHead>
                <TableHead>{{ t('Billing address') }}</TableHead>
                <TableHead class="w-16"></TableHead>
            </template>

            <template #row="{ row }">
                <TableCell>
                    <RouterLink :to="{ name: 'cart', params: { id: row.id } }">
                        {{ row.pickup_code ?? '—' }}
                    </RouterLink>
                </TableCell>
                <TableCell>
                    <Format8601 :date="row.created_at" />
                </TableCell>
                <TableCell>
                    <CartStatusBadge :closed-at="row.closed_at" :refund-state="row.refund_state" />
                </TableCell>
                <TableCell class="text-right">
                    <Money :cents="row.grand_total" />
                </TableCell>
                <TableCell class="text-right">
                    <Money :cents="row.price_subtotal" />
                </TableCell>
                <TableCell class="text-right">
                    <Money :cents="row.sales_tax" />
                </TableCell>
                <TableCell class="text-right">
                    <NumberDisplay :value="row.num_items" />
                </TableCell>
                <TableCell>
                    <AddressDisplay :address="billingAddress(row)" />
                </TableCell>
                <TableCell>
                    <RowActions @delete="list.remove(row.id)" />
                </TableCell>
            </template>
        </ListTable>
    </SearchFilterLayout>
</template>
