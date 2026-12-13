<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

// The frame every dashboard section shares: a title, an optional note, and either the content
// or that section's own empty state (FR-020)

defineProps<{
    title: string;
    description?: string;
    empty?: boolean;
    emptyText?: string;
}>();
</script>

<template>
    <Card class="gap-4" data-test="chart-card">
        <CardHeader>
            <CardTitle class="text-base">{{ title }}</CardTitle>
            <CardDescription v-if="description || $slots.description">
                <slot name="description">{{ description }}</slot>
            </CardDescription>
        </CardHeader>
        <CardContent>
            <p v-if="empty" class="py-10 text-center text-sm text-muted-foreground" data-test="section-empty">{{ emptyText }}</p>
            <slot v-else />
        </CardContent>
    </Card>
</template>
