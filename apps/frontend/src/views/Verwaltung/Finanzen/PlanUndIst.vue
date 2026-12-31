<script setup lang="ts">
import { rechnePlanUndIst } from '@codeanker/api'
import { formatCent } from '@codeanker/helpers'
import { PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { exportLink } from '@/helpers/exportLink'
import BuchungNeuDialog from './BuchungNeuDialog.vue'
import FinanzenRahmen from './FinanzenRahmen.vue'
import { farbe, ganz, useFinanzen, useFinanzrechte, type Posten } from './useFinanzen'

const { veranstaltungId, bearbeitbar } = useFinanzrechte()
const { data: finanzen } = useFinanzen('get')
const erfasst = ref(false)

const bereiche = computed(() =>
  (finanzen.value?.bereiche ?? [])
    .filter(({ posten }) => posten.length > 0)
    .map((bereich) => ({
      ...bereich,
      summe: rechnePlanUndIst(bereich.posten),
      posten: bereich.posten.map((posten) => ({ ...posten, summe: rechnePlanUndIst([posten]) })),
    }))
)
const gesamt = computed(() => rechnePlanUndIst(bereiche.value.flatMap(({ posten }) => posten)))
const zuschuss = computed(() => finanzen.value?.finanzplan?.zuschuss ?? 0)
const uebrig = computed(() => zuschuss.value + gesamt.value.ergebnisIst)

const euro = (cent: number, vorzeichen = false) => formatCent(cent, { ganz: true, vorzeichen })
const zahlen = computed(() => [
  { text: 'Ergebnis geplant', wert: euro(gesamt.value.ergebnisPlan) },
  { text: 'Ergebnis bisher', wert: euro(gesamt.value.ergebnisIst) },
  {
    text: gesamt.value.abweichung < 0 ? 'schlechter als geplant' : 'besser als geplant',
    wert: euro(gesamt.value.abweichung, true),
    farbe: gesamt.value.abweichung < 0 ? ('schlecht' as const) : ('gut' as const),
  },
  { text: 'Zuschuss im Haushalt', wert: euro(zuschuss.value) },
  uebrig.value < 0
    ? { text: 'fehlen trotz Zuschuss', wert: euro(-uebrig.value), farbe: 'schlecht' as const }
    : { text: 'vom Zuschuss übrig', wert: euro(uebrig.value), farbe: 'gut' as const },
])

const offen = computed(() => {
  const { entwurf, zuPruefen } = finanzen.value?.offen ?? { entwurf: null, zuPruefen: 0 }
  const teile = [
    entwurf && `der Entwurf des ${entwurf.nummer}. Abrechnungslaufs (${formatCent(entwurf.betrag, { vorzeichen: true })})`,
    zuPruefen > 0 && (zuPruefen === 1 ? '1 Auslage, die noch zu prüfen ist' : `${zuPruefen} Auslagen, die noch zu prüfen sind`),
  ].filter(Boolean)
  return teile.length === 0
    ? undefined
    : {
        text: `${teile.join(' und ')}.`,
        knopf: entwurf ? 'Zur Abrechnung' : 'Auslagen prüfen',
        to: entwurf ? { name: 'Finanzen Abrechnung' } : { name: 'Finanzen Belege', query: { stand: 'ZU_PRUEFEN' } },
      }
})

/** Beiträge und bestellte T-Shirts kommen aus den Abrechnungsläufen, alles andere aus Buchungen */
const ziel = ({ id, zweck, buchungen, istEinnahmen }: Posten) => {
  if (buchungen > 0) return { name: 'Finanzen Belege', query: { posten: id } }
  return istEinnahmen !== 0 && (zweck === 'TEILNAHMEBEITRAEGE' || zweck === 'TSHIRTS') ? { name: 'Finanzen Abrechnung' } : undefined
}
const felder = ['planAusgaben', 'istAusgaben', 'planEinnahmen', 'istEinnahmen'] as const
const spalten = ['Ausgaben Plan', 'Ausgaben Ist', 'Einnahmen Plan', 'Einnahmen Ist', 'Ergebnis Ist', 'Abweichung vom Plan']
</script>

<template>
  <FinanzenRahmen beschreibung="Alle Posten der Kalkulation neben dem, was bisher gebucht ist.">
    <template #aktionen>
      <ExportKnopf :href="exportLink('sheet/finanzplan', { veranstaltungId })" />
      <Button
        v-if="bearbeitbar"
        class="flex items-center"
        @click="erfasst = true"
      >
        <PlusIcon class="size-5" />
        <span>Beleg erfassen</span>
      </Button>
    </template>

    <Loading v-if="!finanzen" />
    <p v-else-if="bereiche.length === 0">
      Hier ist noch nichts geplant und nichts gebucht. Beginne mit der
      <RouterLink
        :to="{ name: 'Finanzen Kalkulation' }"
        class="font-medium text-primary-700 underline dark:text-primary-400"
        >Kalkulation</RouterLink
      >.
    </p>
    <template v-else>
      <Kennzahlen :zahlen="zahlen" />
      <Hinweis
        v-if="offen"
        art="warnung"
        class="mb-5"
      >
        <span class="flex flex-wrap items-center justify-between gap-3">
          <span><strong class="font-semibold">Noch nicht im Ist:</strong> {{ offen.text }}</span>
          <Button
            color="outline"
            klein
            :to="offen.to"
            >{{ offen.knopf }}</Button
          >
        </span>
      </Hinweis>
      <Hinweis
        v-if="!finanzen.finanzplan?.uebernommenAm"
        art="warnung"
        class="mb-5"
      >
        Der Plan ist noch leer. Übernimm dafür die
        <RouterLink
          :to="{ name: 'Finanzen Kalkulation' }"
          class="font-medium underline"
          >Kalkulation</RouterLink
        >.
      </Hinweis>

      <MengenTabelle label="Plan und Ist je Posten">
        <thead>
          <tr>
            <th scope="col">Posten</th>
            <th
              v-for="(name, i) in spalten"
              :key="name"
              scope="col"
              class="!text-right md:w-[135px]"
              :class="{ 'nur-breit': i < felder.length }"
            >
              {{ name }}
            </th>
          </tr>
        </thead>
        <tbody
          v-for="bereich in bereiche"
          :key="bereich.id"
        >
          <tr class="gruppe">
            <th scope="rowgroup">{{ bereich.name }}</th>
            <td
              v-for="feld in felder"
              :key="feld"
              class="nur-breit !text-right !text-base"
            >
              {{ ganz(bereich.summe[feld]) }}
            </td>
            <td class="!text-right !text-base">{{ ganz(bereich.summe.ergebnisIst) }}</td>
            <td
              class="!text-right !text-base"
              :class="farbe(bereich.summe.abweichung)"
            >
              {{ euro(bereich.summe.abweichung, true) }}
            </td>
          </tr>
          <tr
            v-for="(posten, i) in bereich.posten"
            :key="posten.id"
            class="[&>*]:!py-[7px]"
            :class="{ hinterlegt: i % 2 === 1 }"
          >
            <th scope="row">
              <RouterLink
                v-if="ziel(posten)"
                :to="ziel(posten)!"
                class="font-medium text-primary-700 underline dark:text-primary-400"
                >{{ posten.name }}</RouterLink
              >
              <template v-else>{{ posten.name }}</template>
            </th>
            <td
              v-for="feld in felder"
              :key="feld"
              class="nur-breit !text-right"
              :class="{ 'text-slate-600 dark:text-gray-400': posten[feld] === 0 }"
            >
              {{ ganz(posten[feld]) }}
            </td>
            <td class="!text-right">{{ ganz(posten.summe.ergebnisIst) }}</td>
            <td
              class="!text-right !font-medium"
              :class="farbe(posten.summe.abweichung)"
            >
              {{ euro(posten.summe.abweichung, true) }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="summe hinterlegt">
            <th scope="row">Gesamt</th>
            <td
              v-for="feld in felder"
              :key="feld"
              class="nur-breit !text-right"
            >
              {{ ganz(gesamt[feld]) }}
            </td>
            <td class="!text-right">{{ ganz(gesamt.ergebnisIst) }}</td>
            <td
              class="!text-right"
              :class="farbe(gesamt.abweichung)"
            >
              {{ euro(gesamt.abweichung, true) }}
            </td>
          </tr>
        </tfoot>
      </MengenTabelle>
      <p class="mb-0 mt-5 text-slate-600 dark:text-gray-400">
        Plus bei der Abweichung heißt: besser als geplant. Ein Klick auf den Posten zeigt seine
        Belege.
      </p>
    </template>
    <BuchungNeuDialog
      v-if="erfasst"
      @close="erfasst = false"
    />
  </FinanzenRahmen>
</template>
