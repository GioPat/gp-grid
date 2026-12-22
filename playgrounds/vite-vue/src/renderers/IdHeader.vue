<script setup lang="ts">
import { h } from "vue";
import type { VNode } from "vue";
import type { HeaderControls, SortDirection } from "@gp-grid/vue";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    controls: HeaderControls<VNode | null>;
    sortDirection?: SortDirection;
}>();

const KEY_PATH = "M14 2a8 8 0 0 0-7.7 10.3L2 16.6V22h5.4v-3h3v-3l1.3-1.3A8 8 0 1 0 14 2zm3 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4z";
const LENS_PATH = "M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z";
const LOCK_PATH = "M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z";

const glyph = (path: string): VNode =>
    h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, [
        h("path", { d: path }),
    ]);

const keyIcon = (): VNode => glyph(KEY_PATH);
const filter = (): VNode | null => props.controls.filter({ icon: glyph(LENS_PATH) });
const pin = (): VNode | null => props.controls.pin({ icon: glyph(LOCK_PATH) });
</script>

<template>
    <span class="id-header-key"><component :is="keyIcon" /></span>
    <component :is="controls.label" />
    <span class="gp-grid-header-icons">
        <component v-if="sortDirection" :is="controls.sort" />
        <component :is="filter" />
        <component :is="pin" />
    </span>
</template>

<style scoped>
.id-header-key {
    display: inline-flex;
    margin-inline-end: 6px;
    color: #fbbf24;
}
</style>
