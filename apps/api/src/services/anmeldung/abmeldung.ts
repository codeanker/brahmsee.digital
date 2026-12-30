/** Bei einer Ersatzperson kann das Storno entfallen, siehe Storno-Regeln der Veranstaltung */
export const ERSATZPERSON = 'Ersatzperson rückt nach'

/** Gründe zur Auswahl beim Abmelden */
export const abmeldegruende = ['Krankheit', 'Termin passt nicht', 'Familiäre Gründe', ERSATZPERSON, 'Sonstiges'] as const
