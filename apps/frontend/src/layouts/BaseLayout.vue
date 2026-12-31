<script setup lang="ts">
import { ChevronLeftIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import { computed, onMounted, provide, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'

import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import GlobalSearch from '@/components/GlobalSearch.vue'
import Sidebar from '@/components/LayoutComponents/Sidebar/Sidebar.vue'
import { teilnehmendeNavigation } from '@/components/LayoutComponents/teilnehmendeNavigation'
import UntereLeiste from '@/components/LayoutComponents/UntereLeiste.vue'
import VerwaltungLeiste from '@/components/LayoutComponents/VerwaltungLeiste.vue'
import OfflineHinweis from '@/components/ticket/OfflineHinweis.vue'
import NichtGefunden from '@/components/UIComponents/NichtGefunden.vue'
import Breadcrumbs from '@/components/UIComponents/Breadcrumbs.vue'
import { istTeilnehmend } from '@/composables/useRechte'
import { drawerSpalteKey } from '@/components/UIComponents/drawerSpalte'
import { useBildschirm } from '@/composables/useBildschirm'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSeitenfehler } from '@/composables/useSeitenfehler'
import { einrichtenServiceWorker } from '@/helpers/serviceWorker'

const { title, seitenkopf } = useRouteTitle()
const { istSmartphone, istTablet } = useBildschirm()

/** Teilnehmende haben unterhalb des Schreibtischs immer die Leiste am unteren Rand, nie das Menü */
const teilnehmend = computed(istTeilnehmend)
const leistenPunkte = teilnehmendeNavigation.map(({ name, icon }) => ({ name, icon, to: { name } }))

const menueOffen = ref(false)
provide(drawerSpalteKey, useTemplateRef<HTMLElement>('drawerSpalte'))
const globalSearch = ref()

// Auf kleinen Bildschirmen schließt sich das Menü, sobald eine Seite gewählt wurde
const route = useRoute()
watch(
  () => route.path,
  () => (menueOffen.value = false)
)

const seitenfehler = useSeitenfehler()

onMounted(einrichtenServiceWorker)

const breadcrumbs = useBreadcrumbs()
// Der letzte Eintrag kann die geöffnete Seite selbst sein
const zurueck = computed(() =>
  breadcrumbs.value.filter(({ to }) => !(typeof to === 'object' && 'name' in to && to.name === route.name)).at(-1)
)

function getSearchCommand() {
  return navigator.userAgent.includes('Mac') ? '⌘ K' : 'STR K'
}
</script>

<template>
  <div @keydown.esc="menueOffen = false">
    <GlobalSearch ref="globalSearch" />
    <div
      class="flex h-dvh flex-col overflow-hidden bg-gray-50 text-primary-950 dark:bg-dark-secondary dark:text-gray-200 print:block print:h-auto print:overflow-visible"
    >
      <div class="relative flex min-h-0 grow print:block">
        <div
          class="hidden shrink-0 lg:block lg:w-[257px] print:hidden"
          :class="{ 'md:block md:w-[72px]': !teilnehmend }"
        >
          <Sidebar
            class="absolute inset-y-0 left-0 w-full bg-gray-50 dark:bg-dark-secondary lg:w-[257px]"
            :class="menueOffen ? 'z-modal md:w-64 md:shadow-hover' : 'md:w-[72px]'"
            :schmal="istTablet && !menueOffen"
            @umschalten="menueOffen = !menueOffen"
          />
        </div>
        <Sidebar
          v-if="istSmartphone && !teilnehmend && menueOffen"
          id="menue"
          class="absolute inset-0 z-modal bg-white dark:bg-dark-primary md:hidden print:hidden"
        />
        <div class="relative z-40 flex min-w-0 grow flex-col print:block">
          <div
            v-if="menueOffen"
            class="absolute inset-0 z-modal hidden bg-black/40 md:block lg:hidden"
            @click="menueOffen = false"
          />
          <div
            class="relative z-10 hidden shrink-0 items-center justify-between space-y-1 pb-4 pt-5 print:hidden"
            :class="teilnehmend ? 'lg:flex' : 'md:flex'"
          >
            <div class="flex flex-col justify-center pl-6 lg:pl-7">
              <Breadcrumbs />
              <h5 class="mb-0.5">
                {{ title.name }}
              </h5>
            </div>
            <div class="flex items-center space-x-6 pr-6 lg:pr-7 pb-2">
              <button
                v-if="!teilnehmend"
                type="button"
                class="flex space-x-2 items-center group text-gray-600 dark:text-gray-400"
                @click="globalSearch.showSearch = true"
              >
                <MagnifyingGlassIcon class="h-4" />
                <span>Suche</span>
                <kbd
                  class="px-1.5 py-0.5 border border-gray-200 dark:border-gray-700 rounded-md text-xs font-sans group-hover:border-primary-500 group-hover:text-primary-500 transition-colors duration-200"
                  >{{ getSearchCommand() }}</kbd
                >
              </button>
              <DarkModeSwitch />
            </div>
          </div>
          <div class="flex min-h-0 grow print:block">
          <main
            class="min-w-0 grow overflow-y-auto bg-white p-5 dark:bg-dark-primary lg:p-7 lg:rounded-tl-3xl lg:shadow-hover print:overflow-visible print:p-0 print:shadow-none"
            :class="
              teilnehmend
                ? 'max-lg:pt-[max(20px,env(safe-area-inset-top))]'
                : 'max-md:pt-[max(20px,env(safe-area-inset-top))] md:rounded-tl-3xl md:p-6 md:shadow-hover'
            "
          >
            <div
              v-if="!teilnehmend"
              class="mb-1 flex min-h-11 items-center justify-between gap-3 md:hidden print:hidden"
            >
              <div class="min-w-0">
                <RouterLink
                  v-if="zurueck"
                  :to="zurueck.to"
                  class="flex items-center gap-1 text-primary-700 dark:text-primary-400"
                >
                  <ChevronLeftIcon
                    class="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ zurueck.text }}</span>
                </RouterLink>
                <!-- Seiten ohne eigenen Kopf, z.B. die Einstellungen mit ihren Reitern -->
                <h1
                  v-if="!seitenkopf"
                  class="mb-0 text-2xl font-bold tracking-tight"
                >
                  {{ title.name }}
                </h1>
              </div>
              <button
                v-if="!teilnehmend"
                type="button"
                class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700"
                aria-label="Suche"
                @click="globalSearch.showSearch = true"
              >
                <MagnifyingGlassIcon class="size-5" />
              </button>
            </div>
            <OfflineHinweis />
            <NichtGefunden v-if="seitenfehler" />
            <router-view v-else />
          </main>
            <!-- Drawer neben Tabellen und Plänen, siehe Sheet.vue -->
            <div
              id="drawer-spalte"
              ref="drawerSpalte"
              class="flex shrink-0 print:hidden"
            />
          </div>
        </div>
      </div>
      <UntereLeiste
        v-if="teilnehmend"
        class="lg:hidden print:hidden"
        :class="{ 'max-md:hidden': route.meta.ohneLeiste }"
        :punkte="leistenPunkte"
      />
      <VerwaltungLeiste
        v-else
        v-model:menue-offen="menueOffen"
        class="md:hidden print:hidden"
        :class="{ hidden: route.meta.ohneLeiste }"
      />
    </div>
  </div>
</template>
