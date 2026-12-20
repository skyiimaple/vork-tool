<script setup lang="ts">
import { VIcon, VIconButton } from 'vork-ui'
import type { ToolDefinition } from './catalog'

defineProps<{ tool: ToolDefinition; active: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <article class="tool-card">
    <div class="card-top">
      <span class="tool-icon">
        <v-icon :name="tool.icon" :size="22" />
      </span>
      <v-icon-button
        variant="ghost"
        size="sm"
        class="favorite"
        icon="heart"
        :class="{ 'is-favorite': active }"
        :label="`${active ? '取消收藏' : '收藏'}${tool.name}`"
        :aria-pressed="active"
        @click="$emit('toggle')"
      />
    </div>
    <router-link :to="tool.path" class="tool-link">
      <h2>
        {{ tool.name }}
        <v-icon name="arrow-up-right" :size="16" />
      </h2>
      <p>{{ tool.description }}</p>
      <span class="category">{{ tool.category }}</span>
    </router-link>
  </article>
</template>
