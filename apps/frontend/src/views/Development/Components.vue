<script setup lang="ts">
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import Bausteine from './components/Bausteine.vue'
import Eingaben from './components/Eingaben.vue'
import Fenster from './components/Fenster.vue'
import Grundlagen from './components/Grundlagen.vue'
import Oeffentlich from './components/Oeffentlich.vue'

const { setTitle } = useRouteTitle()
setTitle('Komponenten')

const bereiche = [
  { id: 'grundlagen', name: 'Grundlagen', inhalt: Grundlagen },
  { id: 'bausteine', name: 'Bausteine', inhalt: Bausteine },
  { id: 'eingaben', name: 'Eingabefelder', inhalt: Eingaben },
  { id: 'fenster', name: 'Fenster', inhalt: Fenster },
  { id: 'oeffentlich', name: 'Öffentliche Seiten', inhalt: Oeffentlich },
]
</script>

<template>
  <div>
    <PageHeader
      title="Komponenten"
      description="Seiten setzen nur diese Komponenten zusammen. Fehlt eine, wird sie zuerst im Entwurf geplant."
    />
    <section
      v-for="{ id, name, inhalt } in bereiche"
      :key="id"
      :aria-labelledby="id"
      class="mb-10"
    >
      <h2
        :id="id"
        class="mb-4 text-xl font-bold"
      >
        {{ name }}
      </h2>
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <component :is="inhalt" />
      </div>
    </section>
  </div>
</template>
