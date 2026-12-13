import { useI18n } from 'vue-i18n';

/** Formats integer cents with the app's currency format, the same way Money.vue does. */
export default function useMoney() {
    const { n } = useI18n();

    return (cents: number | null | undefined) => n((cents ?? 0) / 100, 'currency');
}
