<template>
  <div class="grid-size-switch" role="radiogroup" aria-label="宫格规格">
    <button
      v-for="size in GRID_SIZES"
      :key="size"
      type="button"
      role="radio"
      class="grid-size-btn"
      :class="{ active: size === modelValue }"
      :aria-checked="size === modelValue"
      @click="size !== modelValue && emit('change', size)"
    >
      {{ compact ? GRID_SPECS[size].shortName : GRID_SPECS[size].name }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { GridSize } from "../../types/sudoku";
import { GRID_SIZES, GRID_SPECS } from "../../core/grid";

defineProps<{
  modelValue: GridSize;
  compact?: boolean; // 使用短名称（四宫 / 六宫），用于空间紧张的位置
}>();

// 仅上报意图，由父级决定是否切换（作答中需要先确认）
const emit = defineEmits<{
  (e: "change", size: GridSize): void;
}>();
</script>

<style scoped>
.grid-size-switch {
  display: flex;
  gap: 3px;
  padding: 3px;
  background: #e2e8f0;
  border-radius: 10px;
}

.grid-size-btn {
  flex: 1;
  padding: 7px 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  font-size: 0.875rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.grid-size-btn.active {
  background: #ffffff;
  color: #1d4ed8;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.15);
}
</style>
