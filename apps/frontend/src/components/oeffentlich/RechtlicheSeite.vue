<script setup lang="ts">
import { computed, ref } from 'vue'

import dilly from '@/assets/images/dilly_logo.webp'
import { loggedInAccount } from '@/composables/useAuthentication'
import SeitenFuss from './SeitenFuss.vue'

const props = withDefaults(defineProps<{ titel: string; abschnitte?: { id: string; name: string }[] }>(), {
  abschnitte: () => [],
})

const gewaehlt = ref<string>()
const aktiv = computed(() => gewaehlt.value ?? props.abschnitte[0]?.id)
</script>

<template>
  <div class="min-h-svh bg-white text-[16px] leading-[26px] text-primary-950 dark:bg-dark-primary dark:text-gray-200">
    <div class="mx-auto flex max-w-[1064px] flex-col gap-8 px-5 py-7 lg:px-8">
      <header class="flex items-center justify-between">
        <RouterLink
          to="/"
          class="flex items-center gap-2.5 text-[20px] font-semibold text-primary-700 dark:text-primary-500"
        >
          <img
            :src="dilly"
            alt=""
            class="size-11"
          />
          brahmsee.digital
        </RouterLink>
        <RouterLink
          v-if="!loggedInAccount"
          :to="{ name: 'Login' }"
          class="py-2 font-semibold hover:underline"
          >Anmelden →</RouterLink
        >
      </header>
      <h1 class="mb-0 mt-3 text-[34px] font-[450] leading-[42px] tracking-[-0.035em] lg:text-[46px] lg:leading-[54px]">
        {{ titel }}
      </h1>
      <div
        class="grid items-start gap-8"
        :class="{ 'lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10': abschnitte.length > 0 }"
      >
        <nav
          v-if="abschnitte.length > 0"
          aria-label="Abschnitte"
          class="top-6 lg:sticky"
        >
          <a
            v-for="{ id, name } in abschnitte"
            :key="id"
            :href="`#${id}`"
            class="flex h-[42px] items-center border-l-2 pl-3.5 text-[15px]"
            :class="
              id === aktiv
                ? 'border-primary-700 font-semibold text-primary-700 dark:border-primary-500 dark:text-primary-400'
                : 'border-gray-200 text-slate-600 hover:text-primary-700 dark:border-gray-700 dark:text-gray-400'
            "
            :aria-current="id === aktiv ? 'location' : undefined"
            @click="gewaehlt = id"
            >{{ name }}</a
          >
        </nav>
        <main class="rechtstext max-w-[720px] text-slate-700 dark:text-gray-300">
          <slot />
        </main>
      </div>
      <SeitenFuss />
    </div>
  </div>
</template>

<style scoped lang="scss">
.rechtstext :slotted(h2) {
  @apply mb-2 mt-8 scroll-mt-6 text-[20px] font-semibold leading-7 text-primary-950 first:mt-0 dark:text-gray-200;
}

.rechtstext :slotted(p) {
  @apply mb-3;
}
</style>
