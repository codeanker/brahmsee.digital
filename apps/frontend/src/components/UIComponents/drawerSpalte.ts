import type { InjectionKey, Ref } from 'vue'

/** Platz rechts neben dem Inhalt, in dem ein Drawer ab 1536px als Spalte steht */
export const drawerSpalteKey: InjectionKey<Readonly<Ref<HTMLElement | null>>> = Symbol('drawerSpalte')
