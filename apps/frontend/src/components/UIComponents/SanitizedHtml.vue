<script setup lang="ts">
import { h } from 'vue'

import { sanitizeHtml } from '@/helpers/sanitizeHtml'

/**
 * Einzige Stelle, an der gespeichertes HTML ausgegeben wird. Der Inhalt läuft immer durch sanitize-html.
 */
const props = withDefaults(
  defineProps<{
    html?: string | null
    as?: string
  }>(),
  { html: undefined, as: 'div' }
)

const Inhalt = () => h(props.as, { innerHTML: sanitizeHtml(props.html) })
</script>

<template>
  <Inhalt />
</template>
