<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import AddressFields from '@/components/BasicInputs/AddressFields.vue'
import Stammdaten from '@/components/forms/anmeldung/Stammdaten.vue'
import FormContactGeneral from './FormContactGeneral.vue'
import FormEssgewohnheitGeneral from './FormEssgewohnheitGeneral.vue'
import FormNotfallkontakteGeneral from './FormNotfallkontakteGeneral.vue'
import GliederungFeld from './GliederungFeld.vue'
import { formToPatch, personToForm, type Person, type PersonBereich } from './personForm'

const props = defineProps<{
  person: Person
  bereiche: readonly PersonBereich[]
}>()

const zeigt = (bereich: PersonBereich) => props.bereiche.includes(bereich)

const form = ref(personToForm(props.person))

async function speichern() {
  const data = formToPatch(form.value, props.bereiche)
  if (Object.keys(data).length > 0) {
    await apiClient.person.patch.mutate({ id: props.person.id, data })
  }
}

defineExpose({ speichern })
</script>

<template>
  <template v-if="zeigt('person')">
    <Stammdaten v-model="form.stammdaten">
      <GliederungFeld
        v-model="form.gliederung"
        required
      />
    </Stammdaten>
    <AddressFields v-model="form.address" />
  </template>

  <FormContactGeneral
    v-if="zeigt('kontakt')"
    v-model="form.kontakt"
  />

  <div v-if="zeigt('notfall')">
    <FormNotfallkontakteGeneral v-model="form.notfall" />
  </div>

  <template v-if="zeigt('verpflegung')">
    <!-- Mahlzeiten gehören zur Anmeldung und stehen nur dort über den Essgewohnheiten -->
    <slot />
    <FormEssgewohnheitGeneral v-model="form.essen" />
  </template>
</template>
