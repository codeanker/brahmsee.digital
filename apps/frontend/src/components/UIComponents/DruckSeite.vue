<script setup lang="ts">
import { dayjs } from '@codeanker/helpers'
import { useStyleTag } from '@vueuse/core'

import { useAssets } from '@/composables/useAssets'

/** Kopf und Fuß für alles, was aus der Verwaltung gedruckt wird. Alles andere auf der Seite bleibt vom Papier weg. */
const { quer } = defineProps<{ titel: string; untertitel: string; quer?: boolean }>()

const { logoSmall } = useAssets()

const fuss = 'font: 9pt sans-serif; color: #475569;'
useStyleTag(`@media print {
  /* Sonst endet der Ausdruck nach der ersten Seite */
  html, body { display: block !important; height: auto !important; min-height: 0 !important; overflow: visible !important; position: static !important; }
  body:has(> .druckseite) > :not(.druckseite) { display: none !important; }
  .druckseite + .druckseite { break-before: page; }
  @page {
    size: A4${quer ? ' landscape' : ''};
    margin: 12mm 12mm 16mm;
    @bottom-left { content: "Stand ${dayjs().format('D. MMMM YYYY, HH:mm')} Uhr"; ${fuss} }
    @bottom-right { content: "Seite " counter(page) " von " counter(pages); ${fuss} }
  }
}`)
</script>

<template>
  <Teleport to="body">
    <article class="druckseite hidden bg-white text-[10pt] leading-snug text-primary-950 print:block">
      <header class="mb-6 flex items-center justify-between gap-4 border-b-2 border-primary-700 pb-3">
        <div>
          <h1 class="mb-0 text-[19pt] font-bold leading-tight tracking-tight">{{ titel }}</h1>
          <p class="mb-0 text-slate-600">{{ untertitel }}</p>
        </div>
        <span class="relative size-14 shrink-0 overflow-hidden rounded-full bg-primary-700 [print-color-adjust:exact]">
          <img
            :src="logoSmall"
            alt=""
            class="absolute bottom-0 left-1/2 h-10 max-w-none -translate-x-1/2"
          />
        </span>
      </header>
      <slot />
    </article>
  </Teleport>
</template>
