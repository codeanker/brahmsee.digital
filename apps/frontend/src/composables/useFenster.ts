import { useBildschirm } from './useBildschirm'

const felder =
  'input:not([type="hidden"], [type="file"], :disabled), textarea:not(:disabled), select:not(:disabled), button[aria-haspopup="listbox"]:not(:disabled), button[role="combobox"]:not(:disabled)'
/** Kalender und Meldungen hängen außerhalb des Fensters */
const gehoertDazu = '.dp__outer_menu_wrap, .dp__menu, [data-sonner-toaster]'

/** Gemeinsames Verhalten von `Dialog` und `Sheet` */
export function useFenster() {
  const { istSmartphone } = useBildschirm()
  return {
    /** Das Datumsfeld verschluckt Escape auch bei geschlossenem Kalender, das Fenster bliebe dann offen */
    escapeImDatum(event: KeyboardEvent, schliessen: () => void) {
      const imFeld = event.target instanceof Element && event.target.matches('.dp__input')
      if (event.defaultPrevented && imFeld && !document.querySelector('.dp__menu')) schliessen()
    },
    /** Der Fokus beginnt im ersten Feld statt auf „Schließen“. Auf dem Smartphone würde sich sonst gleich die Tastatur öffnen. */
    fokusInsErsteFeld(event: Event) {
      if (istSmartphone.value) return
      // Schalter und Auswahllisten bringen unsichtbare Felder mit, die keinen Fokus annehmen
      const erstes = [...(event.target as HTMLElement).querySelectorAll<HTMLElement>(felder)].find((element) => element.checkVisibility())
      if (!erstes) return
      event.preventDefault()
      erstes.focus()
    },
    /** Ein Klick in den Kalender oder auf eine Meldung schließt das Fenster nicht */
    bleibOffen(event: Event) {
      const { target } = (event as CustomEvent<{ originalEvent: Event }>).detail.originalEvent
      if (target instanceof Element && target.closest(gehoertDazu)) event.preventDefault()
    },
  }
}
