<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import PageTitle from '@/components/layouts/PageTitle.vue';
import { TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import ListTable from '@/components/ListTable.vue';
import SortableTableHead from '@/components/SortableTableHead.vue';
import RowActions from '@/components/RowActions.vue';
import Format8601 from '@/components/Format8601.vue';
import useApi from '@/composables/useApi';
import useListPage from '@/composables/useListPage';

// "We're open" text subscribers (selloutPizza/specs/012-sms-opening-alerts). A signup is
// pending until they reply YES; only confirmed ones are texted by "Notify subscribers".

type SubscriberStatus = 'pending' | 'active' | 'opted_out';

interface Subscriber {
    id: string;
    phone: string;
    status: SubscriberStatus;
    source: 'form' | 'order';
    consented_at: string;
}

const STATUS: Record<SubscriberStatus, { label: string, variant: 'success' | 'secondary' | 'destructive' }> = {
    active: { label: 'Confirmed', variant: 'success' },
    pending: { label: 'Waiting for YES', variant: 'secondary' },
    opted_out: { label: 'Opted out', variant: 'destructive' }
};

const SOURCE: Record<Subscriber['source'], string> = {
    form: 'Signup form',
    order: 'After ordering'
};

const { t } = useI18n();
const $apiCount = useApi('subscriber.count');
const activeCount = ref(0);

const list = useListPage<Subscriber>({
    search: 'subscriber.search',
    remove: 'subscriber.delete',
    defaultSort: { by: 'consented_at', desc: true }
});

function fetchCount() {
    return $apiCount.tryCatch(async () => {
        const response = await $apiCount.run();
        activeCount.value = response.data.activeCount;
    });
}

function onRemove(id: string) {
    return list.remove(id, { successMessage: t('Subscriber removed'), onRemoved: fetchCount });
}

onMounted(fetchCount);
</script>

<template>
    <PageTitle>{{ t('Subscribers') }}</PageTitle>

    <p class="mb-1 text-sm text-muted-foreground">
        {{ t('People who signed up for a text when you open. They\'re only texted once they reply YES to the confirmation.') }}
    </p>
    <p class="mb-4 text-sm font-medium" data-test="active-count">
        {{ t('Confirmed subscribers') }}: {{ activeCount }}
    </p>

    <ListTable :list="list" :columns="5">
        <template #head>
            <SortableTableHead sort-key="phone">{{ t('Phone') }}</SortableTableHead>
            <SortableTableHead sort-key="status">{{ t('Status') }}</SortableTableHead>
            <SortableTableHead sort-key="source">{{ t('Source') }}</SortableTableHead>
            <SortableTableHead sort-key="consented_at">{{ t('Signed up') }}</SortableTableHead>
            <TableHead class="text-right">{{ t('Actions') }}</TableHead>
        </template>

        <template #row="{ row }">
            <TableCell class="tabular-nums">{{ row.phone }}</TableCell>
            <TableCell>
                <Badge :variant="STATUS[row.status]?.variant" data-test="status">{{ t(STATUS[row.status]?.label ?? row.status) }}</Badge>
            </TableCell>
            <TableCell>{{ t(SOURCE[row.source] ?? row.source) }}</TableCell>
            <TableCell>
                <Format8601 :date="row.consented_at" />
            </TableCell>
            <TableCell>
                <RowActions
                    :deletable="row.status !== 'opted_out'"
                    :delete-label="t('Remove subscriber')"
                    :delete-confirm="t('Remove this subscriber?')"
                    @delete="onRemove(row.id)" />
            </TableCell>
        </template>
    </ListTable>
</template>
