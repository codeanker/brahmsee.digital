<script setup lang="ts">
import { ArrowRightIcon, CameraIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useOeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { handlePublicPhotoUpload } from '@/helpers/handleUpload'
import { dayjs } from '@codeanker/helpers'

// Hierher führt das Abschicken der Anmeldung und später der Link aus der E-Mail
const route = useRoute()
const { id, ausschreibung } = useOeffentlicheAusschreibung()
const zugang = computed(() => ({
  unterveranstaltungId: id.value,
  anmeldungId: route.params.anmeldungId as string,
  accessToken: String(route.query.accessToken ?? ''),
}))
/** E-Mail-Adresse, solange man gerade vom Abschicken kommt */
const angemeldet = (history.state as { angemeldet?: string } | null)?.angemeldet

const {
  data: anmeldung,
  isPending,
  refetch,
} = useQuery({
  queryKey: ['oeffentlich', 'foto', zugang],
  // Ein unvollständiger Link gilt wie ein falscher
  queryFn: () => apiClient.anmeldung.accessTokenValidate.query(zugang.value).catch(() => null),
})
const mitFoto = computed(() => anmeldung.value?.unterveranstaltung.veranstaltung.fotoAbfragen)
const { data: foto } = useQuery({
  queryKey: ['oeffentlich', 'foto', computed(() => anmeldung.value?.person.photoId)],
  queryFn: () =>
    apiClient.file.fileGetUrl.query({ id: anmeldung.value!.person.photoId, accessToken: zugang.value.accessToken }),
  enabled: computed(() => !!mitFoto.value && !!anmeldung.value?.person.photoId),
})
const geschlossen = computed(() => dayjs().isAfter(ausschreibung.value?.meldeschluss))

const maxMegabyte = 10
const auswahl = ref<HTMLInputElement>()
const darueber = ref(false)
const {
  mutate: hochladen,
  isPending: laedt,
  error,
} = useMutation({
  mutationFn: async (datei: File) => {
    if (!['image/jpeg', 'image/png'].includes(datei.type)) throw new Error('Das Foto muss ein JPG oder PNG sein.')
    if (datei.size > maxMegabyte * 1024 * 1024) throw new Error(`Das Foto ist größer als ${maxMegabyte} MB.`)
    const { id: fileId } = await handlePublicPhotoUpload(datei, zugang.value)
    await apiClient.anmeldung.anmeldungFotoUpload.mutate({ ...zugang.value, fileId })
    await refetch()
  },
})

function nimm(dateien?: FileList | null) {
  darueber.value = false
  const datei = dateien?.[0]
  if (datei && !laedt.value) hochladen(datei)
  if (auswahl.value) auswahl.value.value = ''
}
</script>

<template>
  <KontoSeite
    ohne-name
    breit
    :title="
      isPending
        ? undefined
        : !anmeldung
          ? 'Dieser Link gilt nicht'
          : angemeldet
            ? `${anmeldung.person.firstname} ist angemeldet`
            : mitFoto
              ? `Foto von ${anmeldung.person.firstname}`
              : 'Kein Foto nötig'
    "
    :description="
      !anmeldung
        ? 'Öffne ihn noch einmal aus der E-Mail oder melde dich an und lade das Foto im Profil hoch.'
        : angemeldet
          ? `${anmeldung.unterveranstaltung.gliederung.name} prüft die Anmeldung. Das Ticket kommt per E-Mail an ${angemeldet}.`
          : !mitFoto
            ? 'Für diese Veranstaltung brauchst du kein Foto.'
            : `Für ${anmeldung.unterveranstaltung.veranstaltung.name} mit ${anmeldung.unterveranstaltung.gliederung.name}.`
    "
  >
    <Loading
      v-if="isPending"
      color="primary"
    />
    <template v-else-if="anmeldung">
      <Card
        v-if="mitFoto"
        :title="anmeldung.person.photoId ? 'Das Foto ist da' : 'Ein Foto fehlt noch'"
        :description="
          anmeldung.person.photoId
            ? `Daran erkennt das Team ${anmeldung.person.firstname} bei der Ankunft.`
            : `Das Team erkennt ${anmeldung.person.firstname} damit bei der Ankunft. Du kannst es auch später nachreichen.`
        "
      >
        <img
          v-if="foto"
          :src="foto"
          :alt="`Foto von ${anmeldung.person.firstname}`"
          class="mx-auto mb-4 max-h-64 rounded-xl object-contain"
        />
        <p
          v-if="geschlossen"
          class="mb-0"
        >
          Der Meldeschluss ist vorbei. Ein neues Foto nimmt nur noch die Gliederung an.
        </p>
        <div
          v-else
          class="flex flex-col items-center gap-2.5 rounded-xl border-2 border-dashed px-5 py-[30px] text-center"
          :class="
            darueber ? 'border-primary-700 bg-primary-50 dark:bg-primary-950' : 'border-gray-400 dark:border-gray-600'
          "
          @dragover.prevent="darueber = true"
          @dragleave="darueber = false"
          @drop.prevent="nimm($event.dataTransfer?.files)"
        >
          <CameraIcon class="size-8 text-primary-700 dark:text-primary-400" />
          <span class="text-[16px]">
            <template v-if="laedt">Das Foto wird hochgeladen …</template>
            <template v-else><b class="font-semibold">Foto hierher ziehen</b> oder auswählen</template>
          </span>
          <span class="text-[14px] text-gray-600 dark:text-gray-400">JPG oder PNG, bis {{ maxMegabyte }} MB</span>
          <Button
            color="outline"
            :disabled="laedt"
            @click="auswahl?.click()"
            >{{ anmeldung.person.photoId ? 'Anderes Foto auswählen' : 'Foto auswählen' }}</Button
          >
          <input
            ref="auswahl"
            type="file"
            accept="image/jpeg,image/png"
            class="!hidden"
            aria-label="Foto"
            @change="nimm(($event.target as HTMLInputElement).files)"
          />
        </div>
        <p
          v-if="error"
          role="alert"
          class="mb-0 mt-3 text-red-700 dark:text-red-400"
        >
          {{ errorMessage(error, error.message) }}
        </p>
      </Card>
      <div class="flex flex-wrap gap-2.5">
        <Button
          v-if="anmeldung.unterveranstaltung.type !== 'CREW'"
          color="secondary"
          gross
          class="flex grow basis-[220px] items-center justify-center"
          :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: id } }"
        >
          <PlusIcon class="size-5" />
          <span>Weiteres Kind anmelden</span>
        </Button>
        <Button
          gross
          class="flex grow basis-[220px] items-center justify-center"
          :to="{ name: 'Tickets' }"
        >
          <span>Zu meinen Anmeldungen</span>
          <ArrowRightIcon class="size-5" />
        </Button>
      </div>
    </template>
  </KontoSeite>
</template>
