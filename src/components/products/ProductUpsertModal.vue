<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { required } from '@vuelidate/validators';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import FormDialog from '@/components/FormDialog.vue';
import FormField from '@/components/FormField.vue';
import MoneyInput from '@/components/MoneyInput.vue';
import ProductTypeSelect from '@/components/productTypes/ProductTypeSelect.vue';
import StripeTaxCodeSelect from '@/components/products/StripeTaxCodeSelect.vue';
import ProductImageField, { type ProductImageChange } from '@/components/products/ProductImageField.vue';
import useUpsertForm from '@/composables/useUpsertForm';
import useApi from '@/composables/useApi';
import useToast from '@/composables/useToast';
import { imageUploadErrorMessage } from '@/utils/productImage';
import { useProducts, useProductTypes } from '@/composables/useLookups';
import { DEFAULT_STRIPE_TAX_CODE } from '@/constants/stripeTaxCodes';

const emit = defineEmits<{ success: [] }>();
const { t } = useI18n();
const products = useProducts();
const productTypes = useProductTypes();

// New products default to the built-in Pizza type
const defaultProductType = () => productTypes.items.value.find((type) => type.built_in)?.value ?? null;

// The picked picture is uploaded only once the product itself has saved, so a new product gets
// its id first (selloutPizza/specs/006-product-images research #7)
const imageChange = ref<ProductImageChange>({ file: null, remove: false });
const uploadImageApi = useApi('product.uploadImage');
const removeImageApi = useApi('product.removeImage');
const { warningToast } = useToast();

async function saveImageChange(response: Record<string, unknown> | undefined) {
    const productId = (response?.data as { id?: string } | undefined)?.id;
    const { file, remove } = imageChange.value;

    if ((!file && !remove) || !productId) {
        return true;
    }

    try {
        if (file) {
            await uploadImageApi.run(productId, file);
        }
        else {
            await removeImageApi.run(productId);
        }
        imageChange.value = { file: null, remove: false };
        return true;
    }
    catch (error) {
        warningToast(file
            ? { title: t('Product saved, but the picture failed to upload. Try again.'), text: t(imageUploadErrorMessage(error)) }
            : { title: t('Product saved, but the picture could not be removed. Try again.') });
        return false;
    }
}

const upsert = useUpsertForm({
    resource: 'product',
    defaults: () => ({
        title: '',
        description: '',
        product_type: defaultProductType() as number | null,
        base_price: 0,
        stripe_tax_code: DEFAULT_STRIPE_TAX_CODE as string | null,
        image_alt: '',
        published: true
    }),
    rules: () => ({ title: { required }, product_type: { required } }),
    successMessage: () => t('Product saved successfully'),
    afterSave: saveImageChange,
    onSaved: () => {
        products.refresh();
        emit('success');
    }
});

// Every open starts with no pending picture change, so a cancelled one is simply dropped
watch(() => upsert.open, (open) => {
    if (open) {
        imageChange.value = { file: null, remove: false };
    }
});

// The types may still be loading when the dialog opens
watch(() => productTypes.items.value, () => {
    if (!upsert.isEdit && upsert.form.product_type === null) {
        upsert.form.product_type = defaultProductType();
    }
});

defineExpose({ show: upsert.show });
</script>

<template>
    <FormDialog
        v-model:open="upsert.open"
        :title="upsert.isEdit ? t('Update product') : t('Create product')"
        :busy="upsert.isBusy"
        content-class="sm:max-w-2xl"
        @submit="upsert.submit">
        <div class="flex items-center gap-2">
            <Checkbox id="product-published" v-model="upsert.form.published" />
            <Label for="product-published">{{ t('Published') }}</Label>
        </div>

        <FormField :label="t('Title')" for="product-title" :field="upsert.v$.title">
            <Input id="product-title" v-model="upsert.form.title" />
        </FormField>

        <FormField :label="t('Description')" for="product-description">
            <Textarea id="product-description" v-model="upsert.form.description" rows="3" class="max-h-60" />
        </FormField>

        <FormField :label="t('Picture')">
            <ProductImageField v-model="imageChange" :current-url="upsert.record?.image" />
        </FormField>

        <FormField :label="t('Picture alt text (optional)')" for="product-image-alt">
            <Input id="product-image-alt" v-model="upsert.form.image_alt" :placeholder="t('Defaults to the title')" />
        </FormField>

        <FormField :label="t('Product type')" :field="upsert.v$.product_type">
            <ProductTypeSelect v-model="upsert.form.product_type" />
        </FormField>

        <FormField :label="t('Price')">
            <MoneyInput v-model="upsert.form.base_price" />
        </FormField>

        <FormField :label="t('Stripe Tax Code')">
            <StripeTaxCodeSelect v-model="upsert.form.stripe_tax_code" />
        </FormField>

        <!-- Stripe ids are server-managed: shown for reference, never sent back -->
        <template v-if="upsert.isEdit">
            <FormField :label="t('Stripe Price ID')">
                <div class="text-sm text-muted-foreground">{{ upsert.record?.stripe_price_id }}</div>
            </FormField>

            <FormField :label="t('Stripe Product ID')">
                <div class="text-sm text-muted-foreground">{{ upsert.record?.stripe_product_id }}</div>
            </FormField>
        </template>
    </FormDialog>
</template>
