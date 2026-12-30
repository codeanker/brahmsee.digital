<script setup lang="ts">
import { LockClosedIcon } from '@heroicons/vue/24/outline'

import Card from '@/components/UIComponents/Card.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { alleRechte } from '@codeanker/api'
import { festeRollen } from './geltungen'
import RechteTabelle from './RechteTabelle.vue'
import RollenMenue from './RollenMenue.vue'

defineProps<{ rolle: keyof typeof festeRollen }>()
</script>

<template>
  <PageHeader
    :title="festeRollen[rolle].name"
    :description="festeRollen[rolle].beschreibung"
  />
  <p
    class="mb-5 flex items-center gap-3 rounded-xl border border-gray-200 bg-slate-50 px-4 py-3 dark:border-gray-700 dark:bg-slate-900"
  >
    <LockClosedIcon
      class="size-5 shrink-0"
      aria-hidden="true"
    />
    {{ festeRollen[rolle].hinweis }} Die Rolle ist fest und lässt sich nicht ändern.
  </p>
  <div
    v-if="rolle === 'system-admin'"
    class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]"
  >
    <Card title="Rechte">
      <RechteTabelle
        :model-value="[...alleRechte]"
        plattform
        gesperrt
      />
    </Card>
    <RollenMenue
      :rechte="alleRechte"
      geltung="PLATTFORM"
    />
  </div>
</template>
