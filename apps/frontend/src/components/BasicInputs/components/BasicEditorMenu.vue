<script setup lang="ts">
import { Editor } from '@tiptap/vue-3'
import { computed } from 'vue'

import MenuItem from './BasicEditorMenuItem.vue'

const props = defineProps<{
  editor: Editor
  /** Nur die Knöpfe für kurze Texte */
  compact?: boolean
  /** Alle Knöpfe, dazu die Auswahl der Überschrift */
  ausfuehrlich?: boolean
}>()

function toggleLink() {
  const chain = props.editor.chain().focus().extendMarkRange('link')
  const href = window.prompt('Adresse des Links', props.editor.getAttributes('link').href ?? 'https://')
  if (href === null) return
  if (href.trim() === '' || href.trim() === 'https://') {
    chain.unsetLink().run()
  } else {
    chain.setLink({ href: href.trim() }).run()
  }
}

const { editor, compact, ausfuehrlich } = props

type Umfang = 'kurz' | 'normal' | 'ausfuehrlich'
const umfang: Umfang = ausfuehrlich ? 'ausfuehrlich' : compact ? 'kurz' : 'normal'

const alle: { icon: string; title: string; nur?: Umfang[]; action: () => void; isActive?: () => boolean }[] = [
  {
    icon: 'h-2',
    title: 'Überschrift',
    nur: ['normal'],
    action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: () => editor.isActive('heading', { level: 2 }),
  },
  {
    icon: 'bold',
    title: 'Fett',
    action: () => editor.chain().focus().toggleBold().run(),
    isActive: () => editor.isActive('bold'),
  },
  {
    icon: 'italic',
    title: 'Kursiv',
    action: () => editor.chain().focus().toggleItalic().run(),
    isActive: () => editor.isActive('italic'),
  },
  {
    icon: 'mark-pen-line',
    title: 'Hervorheben',
    nur: ['ausfuehrlich'],
    action: () => editor.chain().focus().toggleHighlight().run(),
    isActive: () => editor.isActive('highlight'),
  },
  {
    icon: 'list-unordered',
    title: 'Liste',
    action: () => editor.chain().focus().toggleBulletList().run(),
    isActive: () => editor.isActive('bulletList'),
  },
  {
    icon: 'list-ordered',
    title: 'Nummerierte Liste',
    nur: ['normal', 'ausfuehrlich'],
    action: () => editor.chain().focus().toggleOrderedList().run(),
    isActive: () => editor.isActive('orderedList'),
  },
  { icon: 'link', title: 'Link', action: toggleLink, isActive: () => editor.isActive('link') },
  {
    icon: 'arrow-go-back-line',
    title: 'Rückgängig',
    nur: ['ausfuehrlich'],
    action: () => editor.chain().focus().undo().run(),
  },
  {
    icon: 'arrow-go-forward-line',
    title: 'Wiederholen',
    nur: ['ausfuehrlich'],
    action: () => editor.chain().focus().redo().run(),
  },
]
const items = alle.filter(({ nur }) => !nur || nur.includes(umfang))

const absatz = computed({
  get: () => (editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading', { level: 3 }) ? '3' : ''),
  set: (level) => {
    const chain = editor.chain().focus()
    if (level === '') chain.setParagraph().run()
    else chain.setHeading({ level: Number(level) as 2 | 3 }).run()
  },
})
</script>

<template>
  <div class="flex flex-wrap items-center border-b border-gray-300 p-2 dark:border-gray-700">
    <select
      v-if="ausfuehrlich"
      v-model="absatz"
      aria-label="Art des Absatzes"
      class="mr-2 w-auto border-0 bg-transparent py-1 font-medium text-primary-800 dark:text-primary-300"
    >
      <option value="">Text</option>
      <option value="2">Überschrift</option>
      <option value="3">Zwischenüberschrift</option>
    </select>
    <MenuItem
      v-for="{ icon, title, action, isActive } in items"
      :key="icon"
      :icon="icon"
      :title="title"
      :action="action"
      :is-active="isActive"
    />
  </div>
</template>
