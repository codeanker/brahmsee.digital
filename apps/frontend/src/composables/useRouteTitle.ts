import { computed, onUnmounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const state = reactive({
  name: route?.meta?.title || '',
})

/** Zählt statt nur zu schalten: beim Seitenwechsel erscheint der neue Kopf, bevor der alte verschwindet */
const seitenkoepfe = ref(0)

/** Meldet, dass die Seite ihren Titel selbst zeigt */
export function useSeitenkopf() {
  seitenkoepfe.value++
  onUnmounted(() => seitenkoepfe.value--)
}

export function useRouteTitle() {
  const setTitle = (newTitle) => {
    state.name = newTitle
  }

  return {
    title: state,
    setTitle,
    seitenkopf: computed(() => seitenkoepfe.value > 0),
  }
}
