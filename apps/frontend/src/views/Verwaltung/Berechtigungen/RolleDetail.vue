<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { useRouteTitle } from '@/composables/useRouteTitle'
import { festeRollen } from './geltungen'
import RolleBearbeiten from './RolleBearbeiten.vue'
import RolleFest from './RolleFest.vue'

const { setTitle } = useRouteTitle()
setTitle('Rolle')

const route = useRoute()
const id = computed(() => route.params.rolleId as string)
</script>

<template>
  <RolleFest
    v-if="id in festeRollen"
    :key="`fest-${id}`"
    :rolle="id as keyof typeof festeRollen"
  />
  <RolleBearbeiten
    v-else
    :key="id"
    :rolle-id="id"
  />
</template>
