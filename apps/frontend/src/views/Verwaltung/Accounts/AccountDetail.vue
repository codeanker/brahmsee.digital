<script setup lang="ts">
import { ArrowRightIcon, ArrowUturnLeftIcon, CheckCircleIcon, EnvelopeIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import RolleAendern from '@/components/rollen/RolleAendern.vue'
import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import LoginZeile from './LoginZeile.vue'
import { loggedInAccount, logout } from '@/composables/useAuthentication'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { formatAge } from '@/helpers/formatAge'
import { rollenzeitraum } from '@/helpers/rollenzeitraum'
import { getAccountStatusColor } from '@/helpers/getAccountStatusColors'
import { AccountStatusMapping, getEnumOptions, type AccountStatus, type RouterOutput } from '@codeanker/api'
import { dayjs, formatDate } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

const { setTitle } = useRouteTitle()
setTitle('Account')

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const accountId = computed(() => route.params.accountId as string)
const { data: account, error } = useQuery({
  meta: { seite: true },
  queryKey: ['account', 'get', accountId],
  queryFn: () => apiClient.account.verwaltungGet.query({ id: accountId.value }),
})
const eigener = computed(() => accountId.value === loggedInAccount.value?.id)
const name = computed(() => `${account.value?.person.firstname} ${account.value?.person.lastname}`)

const { form, dirty, reset } = useFormDraft(account, ({ email, status, role }) => ({
  email,
  status,
  systemAdmin: role === 'ADMIN',
}))

const punkte: Record<AccountStatus, string> = {
  OFFEN: 'bg-yellow-500',
  AKTIV: 'bg-primary-600',
  DEAKTIVIERT: 'bg-red-600',
}
// „Offen“ ist ein Account nur, bis die Person ihre Adresse bestätigt hat. Von Hand lässt sich das nicht setzen.
const statusOptionen = computed(() =>
  getEnumOptions(AccountStatusMapping)
    .filter(({ value }) => value !== 'OFFEN' || account.value?.status === 'OFFEN')
    .map(({ value, label }) => ({ value, label, dotClass: punkte[value as AccountStatus] }))
)

const { mutate: speichern, isPending: speichert } = useMutation({
  mutationFn: () => apiClient.account.verwaltungPatch.mutate({ id: accountId.value, data: form.value! }),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ['account'] })
    reset()
    toast.success('Änderungen gespeichert')
    // Die laufende Sitzung kennt noch die alten Angaben
    if (eigener.value) await logout()
  },
  onError: (e) => toast.error(errorMessage(e, 'Die Änderungen konnten nicht gespeichert werden.')),
})

const { mutate: linkSenden, isPending: sendet } = useMutation({
  mutationFn: () => apiClient.account.requestPasswordReset.mutate({ email: account.value!.email }),
  onSuccess: () => toast.success(`Link an ${account.value?.email} verschickt`),
  onError: () => toast.error('Der Link konnte nicht verschickt werden.'),
})

const faktorNamen = { APP: 'App mit Code', PASSKEY: 'Passkey' }
const faktorText = computed(() => {
  const faktoren = account.value?.faktoren ?? []
  if (faktoren.length === 0) {
    return account.value?.mitIsc
      ? 'Gilt nur für den Login mit Passwort.'
      : 'Noch nicht eingerichtet. Die Person macht das beim nächsten Login mit Passwort.'
  }
  const wege = faktoren.map(({ art, createdAt }) => `${faktorNamen[art]}, eingerichtet am ${formatDate(createdAt)}.`)
  return [...wege, 'Nach dem Zurücksetzen richtet die Person ihn beim nächsten Login neu ein.'].join(' ')
})
const { mutate: faktorZuruecksetzen, isPending: setztZurueck } = useMutation({
  mutationFn: () => apiClient.account.faktorZuruecksetzen.mutate({ id: accountId.value }),
  onSuccess: async () => {
    toast.success('Zweiter Faktor zurückgesetzt')
    // Damit endet auch die eigene Sitzung
    if (eigener.value) await logout()
    else await queryClient.invalidateQueries({ queryKey: ['account'] })
  },
  onError: (e) => toast.error(errorMessage(e, 'Der zweite Faktor konnte nicht zurückgesetzt werden.')),
})

const { mutate: loeschen, isPending: loescht } = useMutation({
  mutationFn: () => apiClient.account.verwaltungRemove.mutate({ id: accountId.value }),
  onSuccess: async () => {
    reset()
    toast.success('Account gelöscht')
    await router.push({ name: 'Verwaltung Alle Accounts' })
    await queryClient.invalidateQueries({ queryKey: ['account'], refetchType: 'active' })
  },
  onError: (e) => toast.error(errorMessage(e, 'Der Account konnte nicht gelöscht werden.')),
})

const { data: vergaben } = useQuery({
  queryKey: ['rolle', 'vergaben', 'account', accountId],
  queryFn: () =>
    apiClient.rolle.vergaben.query({
      ausschnitt: { accountId: accountId.value },
      table: { pagination: { pageIndex: 0, pageSize: 50 }, filter: {}, orderBy: [] },
    }),
})
type Vergabe = RouterOutput['rolle']['vergaben']['data'][number]
const vergeben = ref(false)
const aendern = ref<Vergabe>()
const offeneAnfragen = computed(() => account.value?.zugriffe.filter((zugriff) => !zugriff.confirmedByGliederung) ?? [])

function zeitpunkt(datum: Date | null) {
  if (!datum) return undefined
  const tag = dayjs(datum)
  if (tag.isSame(dayjs(), 'day')) return tag.format('[Heute], HH:mm')
  if (tag.isSame(dayjs().subtract(1, 'day'), 'day')) return tag.format('[Gestern], HH:mm')
  return tag.format('DD.MM.YYYY, HH:mm')
}
const anmeldung = computed(() => [
  { name: 'Zuletzt angemeldet', wert: zeitpunkt(account.value?.lastLoginAt ?? null) ?? 'Noch nicht erfasst' },
  { name: 'Aktiviert am', wert: account.value?.activatedAt ? formatDate(account.value.activatedAt) : 'Nicht aktiviert' },
])
const personText = computed(() =>
  [account.value?.person.birthday && formatAge(account.value.person.birthday), account.value?.person.gliederung?.name]
    .filter(Boolean)
    .join(', ')
)
</script>

<template>
  <Hinweis
    v-if="error"
    art="warnung"
  >
    <b class="block font-semibold">Diesen Account gibt es nicht</b>
    Er wurde gelöscht oder du hast keinen Zugriff darauf.
  </Hinweis>

  <template v-else-if="account && form">
    <PageHeader
      :title="name"
      :description="account.email"
    >
      <template #badge>
        <Badge
          :color="getAccountStatusColor(account.status)"
          :text="AccountStatusMapping[account.status].human"
        />
      </template>
    </PageHeader>

    <ValidateForm @submit="speichern()">
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Zugang">
            <div class="felder-zeile">
              <BasicInput
                v-model="form.email"
                label="E-Mail-Adresse"
                type="email"
                required
              />
              <BasicSelect
                v-model="form.status"
                label="Status"
                breite="kurz"
                :options="statusOptionen"
              />
            </div>
          </Card>

          <Card
            title="Rollen"
            description="Die Rechte aller Rollen gelten zusammen."
          >
            <template #aside>
              <Button
                v-if="!eigener"
                color="outline"
                klein
                class="flex shrink-0 items-center"
                @click="vergeben = true"
              >
                <PlusIcon class="size-5" />
                <span>Rolle vergeben</span>
              </Button>
            </template>
            <KartenTabelle
              v-if="vergaben && vergaben.data.length + offeneAnfragen.length > 0"
              :spalten="[
                { name: 'Rolle', breite: '28%' },
                { name: 'Gilt für', breite: '36%' },
                { name: 'Zeitraum', breite: '22%' },
                { name: 'Aktion', versteckt: true },
              ]"
            >
              <tr
                v-for="vergabe in vergaben.data"
                :key="vergabe.art + vergabe.id"
              >
                <td>{{ vergabe.rolle.name }}</td>
                <td>{{ vergabe.giltFuer.name }}</td>
                <td>{{ rollenzeitraum(vergabe) }}</td>
                <td>
                  <button
                    v-if="vergabe.aenderbar && vergabe.art !== 'admin'"
                    type="button"
                    class="font-semibold text-primary-700 underline dark:text-primary-400"
                    :aria-label="`${vergabe.rolle.name} für ${vergabe.giltFuer.name} ändern`"
                    @click="aendern = vergabe"
                  >
                    Ändern
                  </button>
                </td>
              </tr>
              <tr
                v-for="{ id, gliederung } in offeneAnfragen"
                :key="`anfrage-${id}`"
              >
                <td>
                  <Badge
                    color="warning"
                    text="Angefragt"
                  />
                </td>
                <td>{{ gliederung.name }}</td>
                <td />
                <td>
                  <RouterLink
                    :to="{ name: 'Berechtigungen Anfragen' }"
                    class="font-semibold text-primary-700 underline dark:text-primary-400"
                    :aria-label="`Anfrage für ${gliederung.name} ansehen`"
                    >Ansehen</RouterLink
                  >
                </td>
              </tr>
            </KartenTabelle>
            <p
              v-else-if="vergaben"
              class="mb-0 text-gray-600 dark:text-gray-400"
            >
              Keine weitere Rolle. Die Person sieht ihre eigenen Anmeldungen und Tickets.
            </p>
          </Card>

          <Card title="Login">
            <ul class="mb-0 list-none pl-0">
              <LoginZeile
                name="Passwort"
                :text="
                  account.mitIsc
                    ? 'Die Person meldet sich über das ISC an. Ein Passwort gibt es hier nicht.'
                    : 'Die Person bekommt eine E-Mail mit einem Link und vergibt es selbst.'
                "
              >
                <Button
                  v-if="!account.mitIsc"
                  color="outline"
                  klein
                  class="flex items-center"
                  :disabled="sendet"
                  @click="linkSenden()"
                >
                  <EnvelopeIcon class="size-5" />
                  <span>Link senden</span>
                </Button>
              </LoginZeile>
              <LoginZeile
                name="Zweiter Faktor"
                :text="faktorText"
              >
                <ConfirmDialog
                  v-if="account.faktoren.length > 0"
                  title="Zweiten Faktor zurücksetzen?"
                  :description="`${name} wird überall abgemeldet und richtet den zweiten Faktor beim nächsten Login neu ein. Setze ihn nur zurück, wenn du sicher weißt, dass die Bitte von dieser Person kommt.`"
                  action="Zurücksetzen"
                  @confirm="faktorZuruecksetzen()"
                >
                  <Button
                    color="outline"
                    klein
                    class="flex items-center"
                    :disabled="setztZurueck"
                  >
                    <ArrowUturnLeftIcon class="size-5" />
                    <span>Zurücksetzen</span>
                  </Button>
                </ConfirmDialog>
              </LoginZeile>
              <LoginZeile
                name="DLRG-Konto (ISC)"
                :text="account.mitIsc ? 'Verknüpft' : 'Nicht verknüpft'"
              >
                <CheckCircleIcon
                  v-if="account.mitIsc"
                  class="size-6 text-primary-700 dark:text-primary-400"
                  aria-hidden="true"
                />
              </LoginZeile>
            </ul>
          </Card>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Rechte">
            <BasicSwitch
              v-model="form.systemAdmin"
              label="System Admin"
              :disabled="eigener"
              :hinweis="
                eigener
                  ? 'Deine eigenen Rollen ändert jemand anderes.'
                  : 'Darf alles auf der gesamten Plattform, auch Rollen und Accounts verwalten.'
              "
            />
          </Card>
          <Card title="Person">
            <div class="flex items-center gap-3">
              <UserLogo
                :name="name"
                :photo-id="account.person.photoId"
                css-classes="size-11 shrink-0"
              />
              <div class="min-w-0">
                <span class="block font-medium">{{ name }}</span>
                <span class="block text-sm text-gray-600 dark:text-gray-400">{{ personText }}</span>
              </div>
            </div>
            <Button
              color="outline"
              class="mt-3 inline-flex items-center"
              :to="{ name: 'Verwaltung Persondetails', params: { personId: account.personId } }"
            >
              <span>Person öffnen</span>
              <ArrowRightIcon class="size-5" />
            </Button>
          </Card>
          <Card title="Anmeldung">
            <DatenListe :daten="anmeldung" />
          </Card>
          <Card
            v-if="!eigener"
            title="Account löschen"
          >
            <p class="mb-3 text-gray-600 dark:text-gray-400">
              Die Person und ihre Anmeldungen bleiben erhalten. Anmelden kann sie sich danach nicht mehr.
            </p>
            <ConfirmDialog
              title="Account löschen?"
              :description="`${name} kann sich danach nicht mehr anmelden. Das lässt sich nicht rückgängig machen.`"
              action="Account löschen"
              @confirm="loeschen()"
            >
              <Button
                color="danger-outline"
                class="flex items-center"
                :disabled="loescht"
              >
                <TrashIcon class="size-5" />
                <span>Löschen</span>
              </Button>
            </ConfirmDialog>
          </Card>
        </div>
      </div>

      <SaveBar
        :dirty="dirty"
        :saving="speichert"
        @discard="reset"
      />
    </ValidateForm>

    <RolleVergeben
      v-if="vergeben"
      :account="account"
      @close="vergeben = false"
    />
    <RolleAendern
      v-if="aendern"
      :key="aendern.id"
      :vergabe="aendern"
      @close="aendern = undefined"
    />
  </template>
</template>
