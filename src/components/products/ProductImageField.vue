<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ImageIcon } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { ACCEPTED_IMAGE_TYPES, imageFileError } from '@/utils/productImage';

// A pending picture change. Nothing is uploaded until the product form is saved, so cancelling
// the dialog keeps the current picture (selloutPizza/specs/006-product-images US2-3).
export interface ProductImageChange {
    file: File | null;
    remove: boolean;
}

const props = defineProps<{ currentUrl?: string | null }>();
const model = defineModel<ProductImageChange>({ required: true });

const { t } = useI18n();
const input = useTemplateRef('input');
const error = ref<string | null>(null);
const previewUrl = ref<string | null>(null);

// Object URLs hold the file in memory until revoked
function setPreview(file: File | null) {
    if (previewUrl.value) {
        URL.revokeObjectURL(previewUrl.value);
    }
    previewUrl.value = file ? URL.createObjectURL(file) : null;
}

watch(() => model.value.file, (file) => setPreview(file));
onBeforeUnmount(() => setPreview(null));

const shownUrl = computed(() => previewUrl.value ?? (model.value.remove ? null : props.currentUrl ?? null));

function onPick(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    target.value = ''; // so picking the same file again still fires change

    if (!file) {
        return;
    }

    error.value = imageFileError(file);

    if (!error.value) {
        model.value = { file, remove: false };
    }
}

// Drops a picked file, and marks the saved picture (if any) for removal on save
function removePicture() {
    error.value = null;
    model.value = { file: null, remove: !!props.currentUrl };
}
</script>

<template>
    <div class="flex items-start gap-4">
        <div class="flex aspect-4/3 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            <img v-if="shownUrl" :src="shownUrl" alt="" class="size-full object-cover" data-test="image-preview">
            <ImageIcon v-else class="size-8 text-muted-foreground" aria-hidden="true" />
        </div>

        <div class="flex flex-col gap-2">
            <input
                ref="input"
                type="file"
                class="hidden"
                :accept="ACCEPTED_IMAGE_TYPES.join(',')"
                data-test="image-input"
                @change="onPick">
            <Button type="button" variant="outline" size="sm" data-test="image-choose" @click="input?.click()">
                {{ shownUrl ? t('Replace picture') : t('Choose picture') }}
            </Button>
            <Button v-if="shownUrl" type="button" variant="ghost" size="sm" data-test="image-remove" @click="removePicture">
                {{ t('Remove picture') }}
            </Button>
            <p class="text-xs text-muted-foreground">{{ t('JPEG, PNG or WebP, up to 10 MB') }}</p>
            <p v-if="error" class="text-xs text-destructive" role="alert" data-test="image-error">{{ t(error) }}</p>
        </div>
    </div>
</template>
