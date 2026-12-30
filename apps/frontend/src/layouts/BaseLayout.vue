<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import GlobalSearch from '@/components/GlobalSearch.vue'
import Sidebar from '@/components/LayoutComponents/Sidebar/Sidebar.vue'
import Breadcrumbs from '@/components/UIComponents/Breadcrumbs.vue'
import MobileMenuButton from '@/components/UIComponents/MobileMenuButton.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { title } = useRouteTitle()

const mobileMenuButton = ref()
const showMobileMenu = ref(false)
const globalSearch = ref()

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
        <div class="print:hidden relative flex items-center justify-between pt-3 pb-3 lg:pt-5 lg:pb-4 shrink-0 space-y-1 z-10">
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
            <div
              class="cursor-pointer flex space-x-2 items-center group text-gray-500"
              @click="globalSearch.showSearch = !globalSearch.showSearch"
            >
              <div>
                <MagnifyingGlassIcon class="h-4" />
              </div>
              <div>Suche</div>

              <div
                class="hidden sm:block px-1.5 py-0.5 border border-gray-200 text-gray-500 rounded-md text-xs group-hover:border-primary-500 group-hover:text-primary-500 transition-colors duration-200"
              >
                <kbd class="font-sans">{{ getSearchCommand() }}</kbd>
              </div>
            </div>
            <DarkModeSwitch />
          </div>
        </div>
        <div class="bg-white dark:bg-dark-primary grow p-5 lg:p-7 lg:rounded-tl-3xl overflow-y-auto shadow-hover print:overflow-visible print:p-0">
          <router-view />
        </div>
      </div>
    </div>
  </div>
</template>
