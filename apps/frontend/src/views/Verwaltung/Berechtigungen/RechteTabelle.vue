<script setup lang="ts">
import { rechtegruppen, stufeVon, type BereichKey, type Stufe } from '@codeanker/api'

/** Je Bereich kein Zugriff, ansehen oder bearbeiten, darunter die Einzelrechte als Häkchen */
const { plattform, gesperrt } = defineProps<{
  /** Manche Bereiche wirken nur mit einer Rolle für die gesamte Plattform */
  plattform: boolean
  gesperrt?: boolean
}>()
const rechte = defineModel<string[]>({ required: true })

const stufen: { value: Stufe | undefined; name: string }[] = [
  { value: undefined, name: 'Kein Zugriff' },
  { value: 'ansehen', name: 'Ansehen' },
  { value: 'bearbeiten', name: 'Bearbeiten' },
]

type Bereich = (typeof rechtegruppen)[number]['bereiche'][number]
const einzelrechte = (bereich: Bereich) => ('einzelrechte' in bereich ? bereich.einzelrechte : [])
const zu = (bereich: Bereich) => gesperrt || 'gesperrt' in bereich || ('nurPlattform' in bereich && !plattform)
const text = (bereich: Bereich) =>
  'nurPlattform' in bereich && !plattform ? 'Nur mit einer Rolle für die gesamte Plattform' : 'text' in bereich ? bereich.text : ''

function setzeStufe(bereich: BereichKey, stufe: Stufe | undefined) {
  const rest = rechte.value.filter((recht) =>
    // Ohne Zugriff auf den Bereich gelten auch seine Einzelrechte nicht
    stufe === undefined
      ? !recht.startsWith(`${bereich}.`)
      : recht !== `${bereich}.ansehen` && recht !== `${bereich}.bearbeiten`
  )
  const neu = stufe === undefined ? [] : stufe === 'ansehen' ? ['ansehen'] : ['ansehen', 'bearbeiten']
  rechte.value = [...rest, ...neu.map((name) => `${bereich}.${name}`)]
}

function schalte(recht: string) {
  rechte.value = rechte.value.includes(recht) ? rechte.value.filter((r) => r !== recht) : [...rechte.value, recht]
}
</script>

<template>
  <table class="w-full">
    <thead>
      <tr class="border-b-2 border-slate-300 dark:border-gray-700 [&_th]:py-3 [&_th]:font-semibold">
        <th
          scope="col"
          class="px-2 text-left"
        >
          Bereich
        </th>
        <th
          v-for="{ name } in stufen"
          :key="name"
          scope="col"
          class="w-[17%] text-center max-md:w-[58px] max-md:hyphens-auto max-md:text-xs"
          lang="de"
        >
          {{ name }}
        </th>
      </tr>
    </thead>
    <tbody
      v-for="gruppe in rechtegruppen"
      :key="gruppe.label"
    >
      <tr>
        <th
          scope="colgroup"
          colspan="4"
          class="px-2 pb-2 pt-4 text-left text-[15px] font-semibold"
        >
          {{ gruppe.label }}
        </th>
      </tr>
      <tr
        v-for="bereich in gruppe.bereiche"
        :key="bereich.key"
        class="align-top even:bg-slate-50 dark:even:bg-slate-800"
      >
        <th
          :id="`bereich-${bereich.key}`"
          scope="row"
          class="px-2 py-2 text-left font-normal"
        >
          <span class="flex min-h-[38px] flex-col justify-center">
            <span class="font-medium">{{ bereich.label }}</span>
            <span
              v-if="text(bereich)"
              class="text-sm text-slate-600 dark:text-gray-400"
              >{{ text(bereich) }}</span
            >
          </span>
          <span
            v-if="einzelrechte(bereich).length > 0"
            class="flex flex-wrap gap-x-6 gap-y-3 pb-2.5 pl-[18px] pt-2 max-md:pl-0 md:-mr-[70%]"
          >
            <label
              v-for="recht in einzelrechte(bereich)"
              :key="recht.key"
              class="flex items-center gap-2.5"
              :class="{ 'text-slate-500 dark:text-gray-500': stufeVon(rechte, bereich.key) === undefined }"
            >
              <input
                type="checkbox"
                :checked="rechte.includes(`${bereich.key}.${recht.key}`)"
                :disabled="zu(bereich) || stufeVon(rechte, bereich.key) === undefined"
                @change="schalte(`${bereich.key}.${recht.key}`)"
              />
              {{ recht.label }}
            </label>
          </span>
        </th>
        <td
          v-for="{ value, name } in stufen"
          :key="name"
          class="py-2 text-center"
        >
          <span class="flex h-[38px] items-center justify-center">
            <input
              type="radio"
              class="radio disabled:checked:!border-slate-400 disabled:checked:!bg-slate-400 dark:disabled:checked:!border-gray-600 dark:disabled:checked:!bg-gray-600"
              :name="`stufe-${bereich.key}`"
              :aria-label="`${bereich.label}: ${name}`"
              :checked="stufeVon(rechte, bereich.key) === value"
              :disabled="zu(bereich)"
              @change="setzeStufe(bereich.key, value)"
            />
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</template>
