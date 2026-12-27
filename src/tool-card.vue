<script setup lang="ts">
import { VIcon, VIconButton } from 'vork-ui'
import type { ToolDefinition } from './catalog'

defineProps<{ tool: ToolDefinition; active: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <article class="tool-card">
    <router-link :to="tool.path" class="tool-link">
      <div class="card-top">
        <span class="tool-icon" aria-hidden="true">
          <v-icon :name="tool.icon" :size="20" />
        </span>
      </div>
      <h2>
        <span class="tool-title-text">{{ tool.name }}</span>
        <v-icon name="arrow-up-right" :size="15" class="tool-link-arrow" />
      </h2>
      <p class="tool-desc">{{ tool.description }}</p>
      <div class="card-meta">
        <span class="category">{{ tool.category }}</span>
      </div>
    </router-link>
    <v-icon-button
      variant="ghost"
      size="sm"
      class="favorite"
      icon="heart"
      :class="{ 'is-favorite': active }"
      :label="`${active ? '取消收藏' : '收藏'}${tool.name}`"
      :aria-pressed="active"
      @click.stop="$emit('toggle')"
    />
  </article>
</template>
