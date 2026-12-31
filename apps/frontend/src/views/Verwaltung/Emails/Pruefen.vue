<script setup lang="ts">
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { ClockIcon, PaperAirplaneIcon, PencilSquareIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicFormGroup from '@/components/BasicInputs/components/BasicFormGroup.vue'
import Zeitfeld from '@/components/BasicInputs/Zeitfeld.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import EmpfaengerTabelle from './EmpfaengerTabelle.vue'
import { adressenText, standBadge, zeitpunkt } from './stand'
import { useBereich, useRundmail } from './useEmails'

const { setTitle } = useRouteTitle()
setTitle('Prüfen und senden')

const route = useRoute()
const router = useRouter()
const { bereich, optionen, adresse } = useBereich()
const id = computed(() => route.params.rundmailId as string)
const { data: rundmail } = useRundmail(id)

const { data: empfaenger, isFetching, refetch } = useQuery({
  queryKey: ['email', 'empfaenger', 'pruefen', id, rundmail],
  queryFn: () =>
    apiClient.email.empfaenger.query({
      bereich: bereich.value,
      auswahl: rundmail.value!.auswahl,
      programmhinweis: rundmail.value!.programmhinweis,
    }),
  enabled: computed(() => rundmail.value !== undefined),
})

const geplant = computed(() => rundmail.value?.zustellung.stand === 'GEPLANT')
const wann = ref<'jetzt' | 'spaeter'>('jetzt')
const tag = ref<Date>()
const uhrzeit = ref('18:00')
watch(
  rundmail,
  (mail) => {
    if (!mail) return
    if (!['ENTWURF', 'GEPLANT'].includes(mail.zustellung.stand)) return void router.replace(adresse('E-Mail Bericht', mail.id))
    if (mail.geplantFuer) {
      wann.value = 'spaeter'
      tag.value = new Date(`${zeitpunkt(mail.geplantFuer, 'YYYY-MM-DD')}T12:00`)
      uhrzeit.value = zeitpunkt(mail.geplantFuer, 'HH:mm')
    }
  },
  { immediate: true }
)

const adressen = computed(() => empfaenger.value?.liste.length ?? 0)
const zusammenfassung = computed(() => {
  if (!rundmail.value) return []
  const { betreff, absender, antwortAn, anhaenge, an } = rundmail.value
  return [
    { name: 'Betreff', wert: betreff || 'Fehlt noch' },
    { name: 'An', wert: an },
    { name: 'Absender', wert: absender },
    ...(antwortAn ? [{ name: 'Antworten an', wert: antwortAn }] : []),
    ...anhaenge.map(({ name, groesse }, index) => ({ name: index === 0 ? 'Anhang' : `Anhang ${index + 1}`, wert: `${name}, ${groesse}` })),
  ]
})

const bestaetigen = ref(false)
const laedt = [['email']]
const { mutate: senden, isPending } = useSpeichern(
  (geplantFuer: Date | null) => apiClient.email.senden.mutate({ id: id.value, geplantFuer }),
  {
    laedt,
    erfolg: (_, geplantFuer) =>
      geplantFuer ? `Die E-Mail geht am ${zeitpunkt(geplantFuer, 'D. MMMM [um] HH:mm')} Uhr raus.` : 'Die E-Mail ist unterwegs.',
    fehler: 'Die E-Mail konnte nicht gesendet werden.',
    danach: () => void router.push(adresse('E-Mails')),
  }
)
const { mutate: aufheben, isPending: hebtAuf } = useSpeichern(() => apiClient.email.planungAufheben.mutate({ id: id.value }), {
  laedt,
  erfolg: 'Der Versand ist abgesagt, die E-Mail ist wieder ein Entwurf.',
  fehler: 'Die Planung konnte nicht aufgehoben werden.',
  danach: () => (wann.value = 'jetzt'),
})
function absenden() {
  if (wann.value === 'jetzt') bestaetigen.value = true
  else senden(dayjs.tz(`${dayjs(tag.value).format('YYYY-MM-DD')} ${uhrzeit.value}`, 'Europe/Berlin').toDate())
}
</script>

<template>
  <Loading v-if="!rundmail || !optionen" />
  <div v-else>
    <PageHeader
      title="Prüfen und senden"
      :description="rundmail.betreff"
    >
      <template
        v-if="geplant"
        #badge
      >
        <Badge v-bind="standBadge(rundmail.zustellung)" />
      </template>
    </PageHeader>
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-vorschau">
      <Card
        title="Wer bekommt die E-Mail?"
        class="min-w-0"
      >
        <Loading v-if="!empfaenger" />
        <template v-else>
          <Hinweis
            v-if="empfaenger.ohneAdresse.length > 0"
            art="warnung"
            class="mb-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span class="min-w-0 basis-64 grow">
                <strong class="font-semibold"
                  >{{ mehrzahl(empfaenger.ohneAdresse.length, 'Person', 'Personen') }} ohne E-Mail-Adresse</strong
                >
                erreichst du so nicht.
                <template v-if="optionen.darf.adressen">Du kannst sie als Liste mit Telefonnummern laden.</template>
              </span>
              <ExportKnopf
                v-if="optionen.darf.adressen"
                :href="exportLink('sheet/rundmail', { rundmail: id, ...bereich })"
                >Liste laden</ExportKnopf
              >
            </div>
          </Hinweis>
          <p v-if="empfaenger.abbestellt > 0">
            {{ mehrzahl(empfaenger.abbestellt, 'Person hat', 'Personen haben') }} Hinweise zum Programm abbestellt und
            {{ empfaenger.abbestellt === 1 ? 'bekommt' : 'bekommen' }} diese E-Mail nicht.
          </p>
          <EmpfaengerTabelle
            :key="`${adressen}`"
            :liste="empfaenger.liste"
            :laedt="isFetching"
            @neu="refetch"
          />
        </template>
      </Card>
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Zusammenfassung">
          <DatenListe :daten="zusammenfassung" />
          <Button
            v-if="optionen.darf.schreiben"
            color="outline"
            class="mt-4 inline-flex items-center"
            :to="adresse('E-Mail schreiben', id)"
          >
            <PencilSquareIcon class="size-5" />
            <span>Bearbeiten</span>
          </Button>
        </Card>
        <Card title="Wann?">
          <p
            v-if="!optionen.darf.senden"
            class="mb-0"
          >
            Zum Senden fehlt dir das Recht. Der Entwurf ist gespeichert, senden kann ihn eine Person aus der Leitung.
          </p>
          <ValidateForm
            v-else
            class="flex flex-col gap-4"
            @submit="absenden"
          >
            <RadioKarten
              v-model="wann"
              label="Zeitpunkt"
              ohne-ueberschrift
              :options="[
                { value: 'jetzt', label: 'Jetzt senden', description: `An ${adressenText(adressen)}` },
                { value: 'spaeter', label: 'Später senden', description: 'Bis dahin kannst du alles noch ändern' },
              ]"
            />
            <div
              v-if="wann === 'spaeter'"
              class="felder-zeile"
            >
              <BasicDatepicker
                v-model="tag"
                label="Datum"
                text-input
                required
                :enable-time-picker="false"
              />
              <BasicFormGroup
                id="uhrzeit"
                label="Uhrzeit"
                breite="zahl"
                required
              >
                <Zeitfeld
                  id="uhrzeit"
                  v-model="uhrzeit"
                  required
                />
              </BasicFormGroup>
            </div>
            <Button
              type="submit"
              gross
              class="flex w-full items-center justify-center"
              :disabled="isPending || adressen === 0"
            >
              <component
                :is="wann === 'jetzt' ? PaperAirplaneIcon : ClockIcon"
                class="size-5"
              />
              <span>{{ wann === 'jetzt' ? 'Jetzt senden' : geplant ? 'Zeitpunkt ändern' : 'Versand planen' }}</span>
            </Button>
            <Button
              v-if="geplant"
              color="outline"
              class="w-full"
              :disabled="hebtAuf"
              @click="aufheben()"
              >Planung aufheben</Button
            >
            <p class="mb-0 text-slate-600 dark:text-gray-400">
              {{
                empfaenger && adressen === 0
                  ? 'In dieser Auswahl ist niemand mit einer E-Mail-Adresse.'
                  : 'Eine versendete E-Mail lässt sich nicht zurückholen.'
              }}
            </p>
          </ValidateForm>
        </Card>
      </div>
    </div>
    <ConfirmDialog
      v-model:open="bestaetigen"
      :title="`An ${adressenText(adressen)} senden?`"
      :description="`„${rundmail.betreff}“ geht sofort raus und lässt sich nicht zurückholen.`"
      action="Senden"
      color="primary"
      @confirm="senden(null)"
    />
  </div>
</template>
