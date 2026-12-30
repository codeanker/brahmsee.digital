<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import GlobalSearch from '@/components/GlobalSearch.vue'
import UntereLeiste from '@/components/LayoutComponents/UntereLeiste.vue'
import Sidebar from '@/components/LayoutComponents/Sidebar/Sidebar.vue'
import Breadcrumbs from '@/components/UIComponents/Breadcrumbs.vue'
import MobileMenuButton from '@/components/UIComponents/MobileMenuButton.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { title } = useRouteTitle()

/** Teilnehmende haben auf dem Smartphone statt des Menüs eine Leiste am unteren Rand */
const teilnehmend = computed(() => loggedInAccount.value?.role === 'USER')

const mobileMenuButton = ref()
const showMobileMenu = ref(false)
const globalSearch = ref()
const darfSuchen = computed(() => ['ADMIN', 'GLIEDERUNG_ADMIN'].includes(loggedInAccount.value?.role ?? ''))

// Auf kleinen Bildschirmen schließt sich das Menü, sobald eine Seite gewählt wurde
const route = useRoute()
watch(
  () => route.path,
  () => {
    if (showMobileMenu.value) {
      showMobileMenu.value = false
      mobileMenuButton.value.animate()
    }
  }
)

function toggleSidebarMenu(show: boolean) {
  if (show !== undefined) {
    showMobileMenu.value = show
  } else {
    showMobileMenu.value = !showMobileMenu.value
  }
  mobileMenuButton.value.animate()
}

function getSearchCommand() {
  return navigator.userAgent.includes('Mac') ? '⌘ K' : 'STR K'
}
</script>

<template>
  <div>
    <GlobalSearch ref="globalSearch" />
    <div
      class="flex h-screen overflow-hidden print:block print:h-auto print:overflow-visible relative apply bg-gray-50 dark:bg-dark-secondary text-primary-950 dark:text-gray-200"
    >
      <Sidebar
        class="shrink-0 h-full p-5 w-64 absolute lg:relative z-50 print:hidden"
        :class="{ 'hidden lg:flex': !showMobileMenu, 'flex bg-white dark:bg-dark-secondary': showMobileMenu }"
      />
      <div class="grow min-w-0 flex flex-col relative z-40">
        <div
          v-if="showMobileMenu"
          class="inset-0 absolute bg-black/40 z-50"
          @click="toggleSidebarMenu(false)"
        />
        <div
          class="print:hidden relative items-center justify-between pt-3 pb-3 lg:pt-5 lg:pb-4 shrink-0 space-y-1 z-10"
          :class="teilnehmend ? 'hidden lg:flex' : 'flex'"
        >
          <div class="flex lg:pl-7">
            <MobileMenuButton
              ref="mobileMenuButton"
              @click="toggleSidebarMenu"
            />
            <div class="flex flex-col justify-center">
              <Breadcrumbs />
              <h5 class="mb-0.5">
                {{ title.name }}
              </h5>
            </div>
          </div>
          <div class="flex items-center space-x-6 pr-5 lg:pr-7 pb-2">
            <button
              v-if="darfSuchen"
              type="button"
              class="flex space-x-2 items-center group text-gray-500 dark:text-gray-400"
              @click="globalSearch.showSearch = true"
            >
              <MagnifyingGlassIcon class="h-4" />
              <span>Suche</span>
              <kbd
                class="hidden sm:block px-1.5 py-0.5 border border-gray-200 dark:border-gray-700 rounded-md text-xs font-sans group-hover:border-primary-500 group-hover:text-primary-500 transition-colors duration-200"
                >{{ getSearchCommand() }}</kbd
              >
            </button>
            <DarkModeSwitch />
          </div>
        </div>
        <main
          class="bg-white dark:bg-dark-primary grow p-5 lg:p-7 lg:rounded-tl-3xl overflow-y-auto shadow-hover print:overflow-visible print:p-0 print:shadow-none"
          :class="{ 'max-lg:pt-[max(20px,env(safe-area-inset-top))]': teilnehmend }"
        >
          <router-view />
        </main>
        <UntereLeiste
          v-if="teilnehmend"
          class="lg:hidden print:hidden"
        />
      </div>
    </div>
  </div>
</template>
