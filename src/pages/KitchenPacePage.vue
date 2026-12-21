<script setup lang="ts">
import { computed, reactive, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import PageTitle from '@/components/layouts/PageTitle.vue';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Overlay from '@/components/Overlay.vue';
import FormField from '@/components/FormField.vue';
import useApi from '@/composables/useApi';
import useToast from '@/composables/useToast';

// How fast the kitchen bakes, for the customer's wait estimate after ordering
// (selloutPizza/specs/009-wait-estimate). The server's QueueEstimate.js reads these until a
// service has enough completed orders to measure its real pace.

const EXAMPLE_PIZZAS_AHEAD = 8;

const { t } = useI18n();
const { successToast } = useToast();
const $apiGet = useApi('tenant.get');
const $apiUpdate = useApi('tenant.updateKitchenPace');

const form = reactive({ minutes_per_batch: 6, oven_capacity: 1 });

// The same whole-bakes rule as the server: pizzas ahead plus one, in bakes of oven_capacity
const exampleMinutes = computed(() => {
    const minutes = Number(form.minutes_per_batch) || 0;
    const capacity = Math.max(1, Number(form.oven_capacity) || 1);

    return Math.ceil((EXAMPLE_PIZZAS_AHEAD + 1) / capacity) * minutes;
});

function fetchData() {
    return $apiGet.tryCatch(async () => {
        const response = await $apiGet.run();
        const tenant = response.data || {};

        form.minutes_per_batch = tenant.minutes_per_batch ?? 6;
        form.oven_capacity = tenant.oven_capacity ?? 1;
    });
}

function onSubmit() {
    if ($apiUpdate.isLoading.value) {
        return;
    }

    return $apiUpdate.tryCatch(async () => {
        await $apiUpdate.run({
            minutes_per_batch: Number(form.minutes_per_batch),
            oven_capacity: Number(form.oven_capacity)
        });
        successToast({ title: t('Kitchen pace saved successfully') });
    });
}

onMounted(fetchData);
</script>

<template>
    <PageTitle>{{ t('Kitchen Pace') }}</PageTitle>

    <Card class="max-w-xl">
        <CardContent>
            <Overlay :show="$apiGet.isLoading.value">
                <form class="grid grid-cols-1 gap-4" @submit.prevent="onSubmit">
                    <p class="text-sm text-muted-foreground">
                        {{ t('Used to show customers how long until their order is ready. Once a service has a few completed orders, the estimate follows the kitchen\'s real pace instead.') }}
                    </p>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField :label="t('Minutes per bake')" for="kitchen-pace-minutes">
                            <Input id="kitchen-pace-minutes" v-model.number="form.minutes_per_batch" type="number" min="1" max="120" required />
                        </FormField>

                        <FormField :label="t('Pizzas per bake')" for="kitchen-pace-capacity">
                            <Input id="kitchen-pace-capacity" v-model.number="form.oven_capacity" type="number" min="1" max="50" required />
                        </FormField>
                    </div>

                    <p class="text-sm text-muted-foreground" data-test="pace-example">
                        {{ t('Example: with {pizzas} pizzas ahead, a 1-pizza order waits about {minutes} min.', { pizzas: EXAMPLE_PIZZAS_AHEAD, minutes: exampleMinutes }) }}
                    </p>

                    <Button type="submit" :disabled="$apiUpdate.isLoading.value" class="w-fit">
                        {{ t('Save') }}
                    </Button>
                </form>
            </Overlay>
        </CardContent>
    </Card>
</template>
