<script setup lang="ts">
import { EyeIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import MarketingVorschau from '@/components/oeffentlich/MarketingVorschau.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import CopyField from '@/components/UIComponents/CopyField.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useMarketing } from '@/composables/useMarketing'
import { abschnitte, abschnittStand } from './marketing/abschnitte'

const { verwaltend } = useAusschreibung()
const { id, seite, link, speichern, isPending } = useMarketing()

const stand = computed(() => (seite.value ? abschnittStand(seite.value) : undefined))
</script>

<template>
  <PageHeader
    v-if="!verwaltend"
    title="Marketingseite"
    description="Über diese Seite melden sich eure Teilnehmenden an."
  />
  <Loading
    v-if="!seite || !stand"
    color="primary"
  />
  <div
    v-else
    class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]"
  >
    <div class="flex min-w-0 flex-col gap-5">
      <Card title="Vorschau">
        <template #aside>
          <Badge
            :color="seite.veroeffentlicht ? 'secondary' : 'muted'"
            :text="seite.veroeffentlicht ? 'Veröffentlicht' : 'Entwurf'"
          />
        </template>
        <div class="max-h-60 overflow-hidden rounded-xl">
          <MarketingVorschau :seite="seite" />
        </div>
        <div
          v-if="link"
          class="mt-3.5 flex flex-wrap gap-2.5"
        >
          <CopyField
            class="min-w-0 grow basis-64"
            label="Link zur Marketingseite"
            :url="link"
          />
          <Button
            color="outline"
            class="flex items-center"
            :href="link"
          >
            <EyeIcon class="size-5" />
            <span>Ansehen</span>
          </Button>
        </div>
        <p
          v-else
          class="mb-0 mt-3.5 text-slate-600 dark:text-gray-400"
        >
          In den Einstellungen der Veranstaltung fehlt die Adresse der Webseite.
        </p>
      </Card>

      <Card title="Abschnitte">
        <ul>
          <li
            v-for="{ id: abschnitt, name } in abschnitte"
            :key="abschnitt"
            class="flex flex-wrap items-center gap-3 border-t border-gray-200 py-3 last:pb-0 dark:border-gray-700"
          >
            <div class="min-w-0 grow">
              <h3 class="mb-0 text-base font-semibold">{{ name }}</h3>
              <p class="mb-0 text-slate-600 dark:text-gray-400">{{ stand[abschnitt].text }}</p>
            </div>
            <Badge
              :color="stand[abschnitt].vollstaendig ? 'secondary' : 'warning'"
              :text="stand[abschnitt].vollstaendig ? 'Vollständig' : 'Unvollständig'"
            />
            <Button
              color="outline"
              :aria-label="`${name} bearbeiten`"
              :to="{ name: 'Marketingseite bearbeiten', params: { unterveranstaltungId: id, abschnitt } }"
              >Bearbeiten</Button
            >
          </li>
        </ul>
      </Card>
    </div>

    <Card title="Sichtbarkeit">
      <div class="flex flex-col gap-5">
        <div>
          <BasicSwitch
            :model-value="seite.veroeffentlicht"
            label="Seite veröffentlicht"
            :disabled="isPending"
            @update:model-value="
              (veroeffentlicht) =>
                speichern({
                  data: { veroeffentlicht },
                  meldung: veroeffentlicht ? 'Die Seite ist jetzt für alle erreichbar' : 'Die Seite ist nicht mehr erreichbar',
                })
            "
          />
          <p class="mb-0 ml-[60px] text-slate-600 dark:text-gray-400">
            {{ seite.veroeffentlicht ? 'Der Link funktioniert für alle' : 'Anmelden geht nur mit einem Anmeldelink' }}
          </p>
        </div>
        <BasicSwitch
          :model-value="seite.landingSettings?.faqVisible ?? false"
          label="Fragen auf der Seite anzeigen"
          :disabled="isPending"
          @update:model-value="
            (faqVisible) =>
              speichern({
                data: { faqVisible },
                meldung: faqVisible ? 'Die Fragen stehen auf der Seite' : 'Die Fragen sind ausgeblendet',
              })
          "
        />
      </div>
    </Card>
  </div>
</template>
