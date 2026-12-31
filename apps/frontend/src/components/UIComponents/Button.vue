<script setup lang="ts">
import { type RouterLinkProps } from 'vue-router'

withDefaults(
  defineProps<{
    color?: Color
    to?: RouterLinkProps['to']
    /** Datei oder fremde Seite, öffnet in einem neuen Tab */
    href?: string
    full?: boolean
    disabled?: boolean
    /** Hoher Knopf für Seiten mit nur einem Formular */
    gross?: boolean
    /** Niedriger Knopf im Kopf einer Karte */
    klein?: boolean
    /** Ganz runde Ecken, für die öffentlichen Seiten */
    rund?: boolean
  }>(),
  {
    color: 'primary',
    full: false,
    disabled: false,
    gross: false,
    klein: false,
    rund: false,
  }
)
type Color = 'primary' | 'secondary' | 'outline' | 'warning' | 'danger' | 'danger-outline' | 'info'
const colors: Record<Color, string> = {
  primary: 'text-white bg-primary-700 hover:bg-primary-600 disabled:hover:bg-primary-700',
  secondary: 'bg-primary-200 hover:bg-primary-300 text-primary-800 disabled:hover:bg-primary-200',
  outline:
    'border border-gray-200 bg-white text-primary-950 hover:bg-gray-50 dark:border-gray-700 dark:bg-transparent dark:text-gray-200 dark:hover:bg-gray-800',
  warning: 'text-white bg-yellow-600 hover:bg-yellow-500 focus:outline-yellow-600',
  danger: 'text-white bg-red-600 hover:bg-red-500 focus:outline-red-600',
  'danger-outline':
    'border border-red-200 bg-white text-red-700 hover:bg-red-50 disabled:hover:bg-white dark:border-red-900 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950',
  info: 'text-white bg-sky-600 hover:bg-sky-500 focus:outline-sky-600',
}
</script>

<template>
  <component
    :is="href ? 'a' : to === undefined ? 'button' : 'router-link'"
    :type="href || to ? undefined : 'button'"
    v-bind="href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {}"
    :disabled="disabled"
    :class="[{ 'w-full justify-center': full, 'cursor-not-allowed opacity-50': disabled }, gross ? 'knopf-gross h-[50px] text-[16px]' : 'text-base', klein ? 'py-1.5' : 'py-[9px]', rund ? 'rounded-full' : 'rounded-lg', colors[color]]"
    class="space-x-2 transition text-center leading-5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-700 px-4"
    :to="to"
  >
    <slot />
  </component>
</template>
