<script setup lang="ts">
import { Editor } from '@tiptap/vue-3'

import MenuItem from './BasicEditorMenuItem.vue'

const props = defineProps<{
  editor: Editor
  /** Nur die Knöpfe für kurze Texte */
  compact?: boolean
}>()

type TMenuItem =
  | {
      type: 'divider'
    }
  | {
      type: 'button'
      icon: string
      title: string
      action: () => void
      isActive?: () => boolean
    }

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

const compactIcons = ['bold', 'italic', 'list-unordered', 'link']

const allItems: TMenuItem[] = [
  {
    type: 'button',
    icon: 'bold',
    title: 'Fett',
    action: () => props.editor.chain().focus().toggleBold().run(),
    isActive: () => props.editor.isActive('bold'),
  },
  {
    type: 'button',
    icon: 'italic',
    title: 'Kursiv',
    action: () => props.editor.chain().focus().toggleItalic().run(),
    isActive: () => props.editor.isActive('italic'),
  },
  {
    type: 'button',
    icon: 'strikethrough',
    title: 'Durchgestrichen',
    action: () => props.editor.chain().focus().toggleStrike().run(),
    isActive: () => props.editor.isActive('strike'),
  },
  // {
  //   icon: 'code-view',
  //   title: 'Code',
  //   action: () => props.editor.chain().focus().toggleCode().run(),
  //   isActive: () => props.editor.isActive('code'),
  // },
  {
    type: 'button',
    icon: 'mark-pen-line',
    title: 'Hervorheben',
    action: () => props.editor.chain().focus().toggleHighlight().run(),
    isActive: () => props.editor.isActive('highlight'),
  },
  {
    type: 'divider',
  },
  // {
  //   icon: 'h-1',
  //   title: 'Heading 1',
  //   action: () => props.editor.chain().focus().toggleHeading({ level: 1 }).run(),
  //   isActive: () => props.editor.isActive('heading', { level: 1 }),
  // },
  {
    type: 'button',
    icon: 'h-2',
    title: 'Überschrift',
    action: () => props.editor.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: () => props.editor.isActive('heading', { level: 2 }),
  },
  {
    type: 'button',
    icon: 'h-3',
    title: 'Kleine Überschrift',
    action: () => props.editor.chain().focus().toggleHeading({ level: 3 }).run(),
    isActive: () => props.editor.isActive('heading', { level: 3 }),
  },
  {
    type: 'button',
    icon: 'paragraph',
    title: 'Absatz',
    action: () => props.editor.chain().focus().setParagraph().run(),
    isActive: () => props.editor.isActive('paragraph'),
  },
  {
    type: 'button',
    icon: 'list-unordered',
    title: 'Liste',
    action: () => props.editor.chain().focus().toggleBulletList().run(),
    isActive: () => props.editor.isActive('bulletList'),
  },
  {
    type: 'button',
    icon: 'list-ordered',
    title: 'Nummerierte Liste',
    action: () => props.editor.chain().focus().toggleOrderedList().run(),
    isActive: () => props.editor.isActive('orderedList'),
  },
  {
    type: 'button',
    icon: 'link',
    title: 'Link',
    action: toggleLink,
    isActive: () => props.editor.isActive('link'),
  },
  // {
  //   icon: 'list-check-2',
  //   title: 'Task List',
  //   action: () => props.editor.chain().focus().toggleTaskList().run(),
  //   isActive: () => props.editor.isActive('taskList'),
  // },
  // {
  //   icon: 'code-box-line',
  //   title: 'Code Block',
  //   action: () => props.editor.chain().focus().toggleCodeBlock().run(),
  //   isActive: () => props.editor.isActive('codeBlock'),
  // },
  // {
  //   type: 'divider',
  // },
  // {
  //   icon: 'double-quotes-l',
  //   title: 'Blockquote',
  //   action: () => props.editor.chain().focus().toggleBlockquote().run(),
  //   isActive: () => props.editor.isActive('blockquote'),
  // },
  // {
  //   icon: 'separator',
  //   title: 'Horizontal Rule',
  //   action: () => props.editor.chain().focus().setHorizontalRule().run(),
  // },
  // {
  //   type: 'divider',
  // },
  // {
  //   icon: 'text-wrap',
  //   title: 'Hard Break',
  //   action: () => props.editor.chain().focus().setHardBreak().run(),
  // },
  // {
  //   icon: 'format-clear',
  //   title: 'Clear Format',
  //   action: () => props.editor.chain().focus().clearNodes().unsetAllMarks().run(),
  // },
  // {
  //   icon: 'arrow-go-back-line',
  //   title: 'Link hinzufügen',
  //   action: () => props.editor.chain().focus().undo().run(),
  // },
  {
    type: 'divider',
  },
  {
    type: 'button',
    icon: 'arrow-go-back-line',
    title: 'Rückgängig',
    action: () => props.editor.chain().focus().undo().run(),
  },
  {
    type: 'button',
    icon: 'arrow-go-forward-line',
    title: 'Wiederholen',
    action: () => props.editor.chain().focus().redo().run(),
  },
]

const items = props.compact
  ? allItems.filter((item) => item.type === 'button' && compactIcons.includes(item.icon))
  : allItems
</script>

<template>
  <div class="flex flex-wrap border-b border-gray-300 dark:border-gray-700 p-2">
    <template v-for="(item, index) in items">
      <div
        v-if="item.type === 'divider'"
        :key="`divider${index}`"
        class="divider"
      />
      <MenuItem
        v-else
        :key="index"
        v-bind="item"
      />
    </template>
  </div>
</template>

<style lang="scss">
.divider {
  background-color: rgba(#fff, 0.25);
  height: 1.25rem;
  margin-left: 0.5rem;
  margin-right: 0.75rem;
  width: 1px;
}
</style>
