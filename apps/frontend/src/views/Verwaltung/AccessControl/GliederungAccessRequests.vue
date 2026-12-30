<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import GliederungAccessTable from '@/components/data/GliederungAccessTable.vue'
import FormGliederungAccess from '@/components/forms/access/FormGliederungAccess.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

const vergeben = ref(false)
</script>

<template>
  <PageHeader
    title="Berechtigungen"
    description="Alle Accounts mit Zugriff auf eine Gliederung und offene Anfragen."
  >
    <Button
      class="flex items-center"
      @click="vergeben = true"
    >
      <PlusIcon class="size-5" />
      <span>Zugriff vergeben</span>
    </Button>
  </PageHeader>

  <GliederungAccessTable />

  <FormGliederungAccess
    v-if="vergeben"
    @close="vergeben = false"
  />
</template>
