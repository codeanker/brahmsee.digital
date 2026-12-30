<script setup lang="ts">
/** Reißlinie eines Tickets mit den beiden ausgestanzten Halbkreisen am Rand */
defineProps<{
  /** Auch auf schmalen Bildschirmen senkrecht */
  klein?: boolean
}>()
</script>

<template>
  <span
    class="relative block shrink-0 border-dashed border-white dark:border-dark-primary"
    :class="klein ? 'my-3.5 w-0 border-l-2' : 'mx-5 h-0 border-t-2 lg:mx-0 lg:my-5 lg:h-auto lg:w-0 lg:border-l-2 lg:border-t-0'"
    aria-hidden="true"
  >
    <span
      v-for="seite in ['anfang', 'ende']"
      :key="seite"
      class="absolute rounded-full bg-white dark:bg-dark-primary"
      :class="
        klein
          ? ['-left-3 size-[22px]', seite === 'anfang' ? '-top-[25px]' : '-bottom-[25px]']
          : [
              '-top-3.5 size-[26px] lg:-left-3.5',
              seite === 'anfang' ? '-left-[33px] lg:-top-[33px]' : '-right-[33px] lg:-bottom-[33px] lg:right-auto lg:top-auto',
            ]
      "
    />
  </span>
</template>
