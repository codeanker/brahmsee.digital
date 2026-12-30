import { nextTick, ref, type Ref } from 'vue'

/**
 * Reihenfolge einer Liste ändern: am Griff ziehen oder mit den Pfeiltasten verschieben.
 * `onDone` läuft erst, wenn die Zeile losgelassen wurde und sich etwas geändert hat.
 */
export function useSortable<T>(list: Ref<T[]>, onDone?: () => void) {
  const grabbed = ref<number>()
  let changed = false

  function move(from: number, to: number): boolean {
    if (from === to || to < 0 || to >= list.value.length) return false
    const next = [...list.value]
    next.splice(to, 0, ...next.splice(from, 1))
    list.value = next
    return true
  }

  function moveAndSave(from: number, to: number) {
    if (move(from, to)) onDone?.()
  }

  const grip = (index: number) => ({
    // Nur am Griff ziehen, sonst ließe sich in den Eingabefeldern kein Text markieren
    onPointerdown: () => (grabbed.value = index),
    onPointerup: () => (grabbed.value = undefined),
    onKeydown: (event: KeyboardEvent) => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
      if (step === undefined) return
      event.preventDefault()
      const target = event.currentTarget as HTMLElement
      moveAndSave(index, index + step)
      nextTick(() => target.focus())
    },
  })

  const row = (index: number) => ({
    draggable: grabbed.value === index,
    onDragstart: () => (changed = false),
    onDragover: (event: DragEvent) => {
      if (grabbed.value === undefined) return
      event.preventDefault()
      if (move(grabbed.value, index)) {
        grabbed.value = index
        changed = true
      }
    },
    onDrop: (event: DragEvent) => event.preventDefault(),
    onDragend: () => {
      grabbed.value = undefined
      if (changed) onDone?.()
    },
  })

  return { grabbed, grip, row, moveAndSave }
}
