import { computed, ref, watch, type Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

/**
 * Arbeitskopie für ein Formular. `dirty` ist gesetzt, sobald sie von den gespeicherten Angaben abweicht. Wer die
 * Seite dann verlässt, wird vorher gefragt.
 */
export function useFormDraft<TSource, TForm>(source: Ref<TSource | undefined>, toForm: (source: TSource) => TForm) {
  const saved = computed(() => (source.value === undefined ? undefined : JSON.stringify(toForm(source.value))))
  const form = ref<TForm>()
  const dirty = computed(() => form.value !== undefined && JSON.stringify(form.value) !== saved.value)

  function reset() {
    form.value = source.value === undefined ? undefined : toForm(source.value)
  }

  // Neue Daten vom Server übernehmen, aber keine Eingaben überschreiben
  watch(
    saved,
    (_, previous) => {
      if (form.value === undefined || JSON.stringify(form.value) === previous) reset()
    },
    { immediate: true }
  )

  onBeforeRouteLeave(() => !dirty.value || window.confirm('Deine Änderungen sind noch nicht gespeichert. Seite verlassen?'))

  return { form, dirty, reset }
}
