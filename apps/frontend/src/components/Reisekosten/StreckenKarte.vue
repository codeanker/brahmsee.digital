<script setup lang="ts">
import { computed } from 'vue'

/** Gefahrene Strecke auf der Karte. Ohne Kartenbild bleibt die Linie auf neutralem Grund. */
const { karte, von, nach } = defineProps<{
  karte: { breite: number; hoehe: number; linie: number[][]; bild: string | null }
  von: string
  nach: string
}>()

const punkte = computed(() => karte.linie.map((punkt) => punkt.join(',')).join(' '))
const enden = computed(() =>
  [
    { name: von, punkt: karte.linie[0], start: true },
    { name: nach, punkt: karte.linie.at(-1), start: false },
  ].flatMap(({ name, punkt, start }) => {
    const [x, y] = punkt ?? []
    return x === undefined || y === undefined ? [] : [{ name, x, y, start }]
  })
)
</script>

<template>
  <figure class="mb-0">
    <svg
      :viewBox="`0 0 ${karte.breite} ${karte.hoehe}`"
      class="w-full rounded-xl bg-slate-100 dark:bg-slate-800"
      role="img"
      :aria-label="`Karte der Strecke von ${von} nach ${nach}`"
    >
      <image
        v-if="karte.bild"
        :href="karte.bild"
        :width="karte.breite"
        :height="karte.hoehe"
      />
      <polyline
        :points="punkte"
        fill="none"
        stroke="#fff"
        stroke-width="10"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <polyline
        :points="punkte"
        fill="none"
        stroke="#15803d"
        stroke-width="6"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <g
        v-for="{ name, x, y, start } in enden"
        :key="String(start)"
      >
        <circle
          :cx="x"
          :cy="y"
          r="9"
          :fill="start ? '#fff' : '#15803d'"
          :stroke="start ? '#15803d' : '#fff'"
          :stroke-width="start ? 6 : 3"
        />
        <text
          :x="Math.min(Math.max(x, 60), karte.breite - 60)"
          :y="y > 40 ? y - 18 : y + 34"
          text-anchor="middle"
          font-size="16"
          font-weight="600"
          fill="#052e16"
          stroke="#fff"
          stroke-width="4"
          paint-order="stroke"
        >
          {{ name }}
        </text>
      </g>
    </svg>
    <figcaption
      v-if="karte.bild"
      class="mt-1 text-right text-xs text-slate-600 dark:text-gray-400"
    >
      © TomTom
    </figcaption>
  </figure>
</template>
