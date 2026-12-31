<template>
  <!-- Knöpfe am unteren Rand des Smartphones. Die Seite darum braucht die Klasse `schritt-seite`. -->
  <div
    class="sticky -bottom-5 z-10 -mx-5 mt-auto flex flex-col gap-2 border-t border-gray-200 bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 dark:border-gray-700 dark:bg-dark-primary md:hidden"
  >
    <slot />
  </div>
</template>
