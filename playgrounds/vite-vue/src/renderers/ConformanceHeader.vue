<script setup lang="ts">
import { h } from "vue";
import type { VNode } from "vue";
import type { HeaderControls } from "@gp-grid/vue";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  controls: HeaderControls<VNode | null>;
  columnId: string;
}>();

const filter = (): VNode | null =>
  props.controls.filter({ icon: h("span", { "data-testid": "custom-funnel" }, "F") });
</script>

<!-- Custom header of the header-controls specs: the built-in controls
     rearranged around a marker, no pin, and a custom filter icon. -->
<template>
  <component :is="filter" />
  <span data-testid="custom-header-mark">{{ columnId }}</span>
  <component :is="controls.label" />
  <component :is="controls.sort" />
</template>
