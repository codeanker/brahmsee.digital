<script setup lang="ts">
import { ArrowRightIcon, CheckCircleIcon, EnvelopeIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import FormGliederungAccess from '@/components/forms/access/FormGliederungAccess.vue'
import Alert from '@/components/UIComponents/Alert.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { loggedInAccount, logout } from '@/composables/useAuthentication'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { useZugriffEntziehen } from '@/composables/useZugriffEntziehen'
import { formatAge } from '@/helpers/formatAge'
import { getAccountStatusColor } from '@/helpers/getAccountStatusColors'
import { AccountStatusMapping, getEnumOptions, roleMapping, type AccountStatus } from '@codeanker/api'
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

const { form, dirty, reset } = useFormDraft(account, ({ email, status, role }) => ({ email, status, role }))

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

const vergeben = ref(false)
const { mutate: entziehen, isPending: entzieht } = useZugriffEntziehen()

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
  <Alert
    v-if="error"
    type="danger"
    title="Diesen Account gibt es nicht"
  >
    Er wurde gelöscht oder du hast keinen Zugriff darauf.
  </Alert>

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
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Zugang">
            <div class="grid gap-4 md:grid-cols-2">
              <BasicInput
                v-model="form.email"
                label="E-Mail-Adresse"
                type="email"
                required
              />
              <BasicSelect
                v-model="form.status"
                label="Status"
                :options="statusOptionen"
              />
              <BasicSelect
                v-model="form.role"
                label="Rolle"
                :options="getEnumOptions(roleMapping)"
              />
            </div>
            <p
              v-if="account.zugriffe.length > 0 && form.role !== 'GLIEDERUNG_ADMIN' && form.role !== account.role"
              class="mb-0 mt-3 text-yellow-800 dark:text-yellow-300"
            >
              Mit dieser Rolle verliert der Account den Zugriff auf seine Gliederungen.
            </p>
          </Card>

          <Card
            title="Zugriff auf Gliederungen"
            description="Diese Gliederungen darf der Account verwalten."
          >
            <template #aside>
              <Button
                v-if="account.role !== 'ADMIN'"
                color="outline"
                class="flex items-center !py-1.5"
                @click="vergeben = true"
              >
                <PlusIcon class="size-5" />
                <span>Zugriff vergeben</span>
              </Button>
            </template>
            <KartenTabelle
              v-if="account.zugriffe.length > 0"
              :spalten="[
                { name: 'Gliederung', breite: '44%' },
                { name: 'Seit', breite: '18%' },
                { name: 'Bestätigt', breite: '22%' },
                { name: 'Aktion', versteckt: true },
              ]"
            >
              <tr
                v-for="{ id, gliederung, createdAt, confirmedByGliederung } in account.zugriffe"
                :key="id"
              >
                <td>
                  <RouterLink
                    :to="{ name: 'Verwaltung Gliederungsdetails', params: { gliederungId: gliederung.id } }"
                    class="hover:underline"
                    >{{ gliederung.name }}</RouterLink
                  >
                </td>
                <td>{{ formatDate(createdAt) }}</td>
                <td>
                  <Badge
                    :color="confirmedByGliederung ? 'secondary' : 'warning'"
                    :text="confirmedByGliederung ? 'Bestätigt' : 'Angefragt'"
                  />
                </td>
                <td>
                  <ConfirmDialog
                    title="Zugriff entziehen?"
                    :description="`${name} kann ${gliederung.name} danach nicht mehr verwalten und bekommt eine E-Mail.`"
                    action="Entziehen"
                    @confirm="entziehen(id)"
                  >
                    <button
                      type="button"
                      class="font-medium text-primary-700 underline dark:text-primary-400"
                      :disabled="entzieht"
                      :aria-label="`Zugriff auf ${gliederung.name} entziehen`"
                    >
                      Entziehen
                    </button>
                  </ConfirmDialog>
                </td>
              </tr>
            </KartenTabelle>
            <p
              v-else
              class="mb-0 text-slate-600 dark:text-gray-400"
            >
              {{ account.role === 'ADMIN' ? 'Als Admin sieht der Account alle Gliederungen.' : 'Kein Zugriff auf Gliederungen.' }}
            </p>
          </Card>

          <Card title="Passwort">
            <p
              v-if="account.mitIsc"
              class="mb-0 text-slate-600 dark:text-gray-400"
            >
              Die Person meldet sich über das ISC an. Ein Passwort gibt es hier nicht.
            </p>
            <template v-else>
              <p class="mb-3 text-slate-600 dark:text-gray-400">
                Die Person bekommt eine E-Mail mit einem Link und vergibt das Passwort selbst.
              </p>
              <Button
                color="outline"
                class="flex items-center"
                :disabled="sendet"
                @click="linkSenden()"
              >
                <EnvelopeIcon class="size-5" />
                <span>Link zum Zurücksetzen senden</span>
              </Button>
            </template>
          </Card>

          <Card
            v-if="!eigener"
            title="Account löschen"
          >
            <p class="mb-3 max-w-lg text-slate-600 dark:text-gray-400">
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
                <span>Account löschen</span>
              </Button>
            </ConfirmDialog>
          </Card>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Person">
            <div class="flex items-center gap-3">
              <UserLogo
                :name="name"
                :photo-id="account.person.photoId"
                css-classes="size-11 shrink-0"
              />
              <div class="min-w-0">
                <span class="block font-medium">{{ name }}</span>
                <span class="block text-sm text-slate-600 dark:text-gray-400">{{ personText }}</span>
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
            <p
              v-if="account.mitIsc"
              class="mb-0 mt-3 flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800"
            >
              <CheckCircleIcon class="size-5 shrink-0 text-primary-700 dark:text-primary-400" />
              Mit DLRG-Konto (ISC) verknüpft
            </p>
          </Card>
        </div>
      </div>

      <SaveBar
        :dirty="dirty"
        :saving="speichert"
        @discard="reset"
      />
    </ValidateForm>

    <FormGliederungAccess
      v-if="vergeben"
      :account-id="account.id"
      :description="name"
      @close="vergeben = false"
    />
  </template>
</template>
