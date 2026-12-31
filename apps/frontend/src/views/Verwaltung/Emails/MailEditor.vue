<script setup lang="ts">
import { ChevronDownIcon } from '@heroicons/vue/24/outline'
import { Link } from '@tiptap/extension-link'
import { StarterKit } from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'
import { ref, toRaw, unref, watch } from 'vue'

import MenuItem from '@/components/BasicInputs/components/BasicEditorMenuItem.vue'
import {
  platzhalter as platzhalterNamen,
  platzhalterRundmail,
  type MailInhalt,
  type Platzhalter,
  type Ziel,
} from '@codeanker/api'
import EinfuegenDialog, { type Einfuegen } from './EinfuegenDialog.vue'
import { sauber } from './mailInhalt'
import { mailKnoten, neueAngaben } from './mailKnoten'

/** Texteditor für E-Mails mit Platzhaltern, Angaben, Bildern und Schaltflächen */
const {
  platzhalter = platzhalterRundmail,
  ziele = ['TICKETS', 'PROGRAMM', 'FOTO', 'ADRESSE'],
  bausteine = [],
  foto = true,
  farbe = '#15803d',
  disabled = false,
} = defineProps<{
  label: string
  platzhalter?: readonly Platzhalter[]
  ziele?: readonly Ziel[]
  /** Teile, die der Server füllt und die bei dieser E-Mail möglich sind */
  bausteine?: { name: 'ticket' | 'kontohinweis'; text: string }[]
  /** Ohne Foto gibt es weder die Kinder ohne Foto noch den Knopf zum Hochladen */
  foto?: boolean
  /** Farbe der Schaltflächen */
  farbe?: string
  disabled?: boolean
}>()
const model = defineModel<MailInhalt>({ required: true })

const einfuegen = ref<Einfuegen>()

const editor = useEditor({
  extensions: [
    StarterKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      horizontalRule: false,
      strike: false,
      heading: { levels: [2] },
    }),
    Link.configure({ protocols: ['https', 'http', 'mailto', 'tel'], openOnClick: false, HTMLAttributes: { class: 'link' } }),
    ...mailKnoten,
  ],
  content: toRaw(unref(model)),
  editable: !disabled,
  editorProps: {
    attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Text' },
    handleDoubleClickOn: (_, __, { type, attrs }) => bearbeite(type.name, attrs),
    handleKeyDown: (view, { key }) => {
      if (key !== 'Enter' || !('node' in view.state.selection)) return false
      const { type, attrs } = view.state.selection.node as { type: { name: string }; attrs: Record<string, unknown> }
      return bearbeite(type.name, attrs)
    },
  },
  onUpdate: ({ editor }) => {
    model.value = sauber(editor.getJSON() as MailInhalt)
  },
})

watch(model, (inhalt) => {
  const { value } = editor
  if (value && JSON.stringify(sauber(value.getJSON() as MailInhalt)) !== JSON.stringify(sauber(inhalt))) {
    value.commands.setContent(inhalt, false)
  }
})
watch(
  () => disabled,
  () => editor.value?.setEditable(!disabled)
)

function bearbeite(art: string, attrs: Record<string, unknown>) {
  if (disabled) return false
  if (art === 'schaltflaeche') {
    einfuegen.value = { art, bearbeitet: true, ...(attrs as { text: string; ziel: Ziel; adresse: string }) }
    return true
  }
  if (art === 'bild') {
    einfuegen.value = { art, bearbeitet: true, ...(attrs as { bildId: string; text: string }) }
    return true
  }
  return false
}

function oeffne(art: 'link' | 'schaltflaeche' | 'bild') {
  const { value } = editor
  if (!value) return
  if (art === 'link') einfuegen.value = { art, adresse: (value.getAttributes('link').href as string | undefined) ?? '' }
  else if (!value.isActive(art) || !bearbeite(art, value.getAttributes(art))) {
    einfuegen.value = art === 'bild' ? { art, bildId: '', text: '' } : { art, text: '', ziel: ziele[0]!, adresse: '' }
  }
}

function uebernehmen(eintrag: Einfuegen) {
  einfuegen.value = undefined
  const chain = editor.value?.chain().focus()
  if (!chain) return
  if (eintrag.art === 'link') {
    const { adresse } = eintrag
    const link = chain.extendMarkRange('link')
    if (adresse === '') link.unsetLink().run()
    // Ohne markierten Text steht die Adresse selbst da
    else if (editor.value?.state.selection.empty && !editor.value.isActive('link')) {
      chain.insertContent({ type: 'text', text: adresse, marks: [{ type: 'link', attrs: { href: adresse } }] }).run()
    } else link.setLink({ href: adresse }).run()
    return
  }
  const { art, bearbeitet, ...attrs } = eintrag
  if (bearbeitet) chain.updateAttributes(art, attrs).run()
  else chain.insertContent({ type: art, attrs }).run()
}

/** Fügt den Kasten ein und setzt die Schreibmarke in die erste Bezeichnung */
function fuegeAngabenEin() {
  const { value } = editor
  if (!value) return
  const vorher = value.state.selection.from
  value.chain().focus().insertContent(neueAngaben).run()
  let anfang: number | undefined
  value.state.doc.descendants((knoten, position) => {
    // In einem leeren Absatz ersetzt der Kasten den Absatz und beginnt eine Stelle vor der Schreibmarke
    if (anfang === undefined && knoten.type.name === 'angaben' && position >= vorher - 1) anfang = position
    return anfang === undefined
  })
  if (anfang !== undefined) value.commands.setTextSelection(anfang + 3)
}

const knoepfe = [
  {
    icon: 'h-2',
    title: 'Überschrift',
    action: () => editor.value?.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: () => editor.value?.isActive('heading') ?? false,
  },
  {
    icon: 'bold',
    title: 'Fett',
    action: () => editor.value?.chain().focus().toggleBold().run(),
    isActive: () => editor.value?.isActive('bold') ?? false,
  },
  {
    icon: 'italic',
    title: 'Kursiv',
    action: () => editor.value?.chain().focus().toggleItalic().run(),
    isActive: () => editor.value?.isActive('italic') ?? false,
  },
  { icon: 'link', title: 'Link', action: () => oeffne('link'), isActive: () => editor.value?.isActive('link') ?? false },
]
const teile = [
  {
    icon: 'list-unordered',
    title: 'Liste',
    action: () => editor.value?.chain().focus().toggleBulletList().run(),
    isActive: () => editor.value?.isActive('bulletList') ?? false,
  },
  { icon: 'image-line', title: 'Bild', action: () => oeffne('bild') },
  { icon: 'cursor-line', title: 'Schaltfläche', action: () => oeffne('schaltflaeche') },
  { icon: 'table-line', title: 'Kasten mit Angaben', action: fuegeAngabenEin },
]
const verlauf = [
  { icon: 'arrow-go-back-line', title: 'Rückgängig', action: () => editor.value?.chain().focus().undo().run() },
  { icon: 'arrow-go-forward-line', title: 'Wiederholen', action: () => editor.value?.chain().focus().redo().run() },
]
</script>

<template>
  <div>
    <p class="mb-1.5 font-medium">{{ label }}</p>
    <div
      class="maileditor rounded-lg border border-gray-300 focus-within:border-primary-700 dark:border-gray-700 dark:bg-dark-secondary"
      :style="{ '--mailfarbe': farbe }"
    >
      <div
        v-if="!disabled"
        class="flex flex-wrap items-center gap-y-1 border-b border-gray-300 px-2.5 py-1.5 dark:border-gray-700"
        role="toolbar"
        aria-label="Text gestalten"
      >
        <MenuItem
          v-for="knopf in knoepfe"
          v-bind="knopf"
          :key="knopf.icon"
        />
        <span class="mx-1.5 h-5 w-px bg-gray-300 dark:bg-gray-700" />
        <MenuItem
          v-for="teil in teile"
          v-bind="teil"
          :key="teil.icon"
        />
        <span class="mx-1.5 h-5 w-px bg-gray-300 dark:bg-gray-700" />
        <DropdownMenuRoot :modal="false">
          <DropdownMenuTrigger
            class="flex h-[34px] items-center gap-2 rounded-lg bg-primary-200 px-3.5 font-medium text-primary-800 hover:bg-primary-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
          >
            Platzhalter
            <ChevronDownIcon
              class="size-4"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuPortal>
            <DropdownMenuContent
              align="start"
              :side-offset="6"
              class="z-popover max-h-[min(400px,var(--reka-dropdown-menu-content-available-height))] min-w-56 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
              @close-auto-focus.prevent="editor?.commands.focus()"
            >
              <DropdownMenuItem
                v-for="name in platzhalter.filter((eintrag) => foto || eintrag !== 'fotoFehlt')"
                :key="name"
                class="cursor-pointer rounded-md px-3 py-2 text-primary-950 outline-none data-[highlighted]:bg-primary-50 dark:text-gray-200 dark:data-[highlighted]:bg-gray-800"
                @select="editor?.chain().insertContent({ type: 'platzhalter', attrs: { name } }).run()"
                >{{ platzhalterNamen[name] }}</DropdownMenuItem
              >
              <DropdownMenuItem
                v-for="{ name, text } in bausteine"
                :key="name"
                class="cursor-pointer rounded-md px-3 py-2 text-primary-950 outline-none data-[highlighted]:bg-primary-50 dark:text-gray-200 dark:data-[highlighted]:bg-gray-800"
                @select="editor?.chain().insertContent({ type: name }).run()"
                >{{ text }}</DropdownMenuItem
              >
            </DropdownMenuContent>
          </DropdownMenuPortal>
        </DropdownMenuRoot>
        <span class="ml-auto flex">
          <MenuItem
            v-for="knopf in verlauf"
            v-bind="knopf"
            :key="knopf.icon"
          />
        </span>
      </div>
      <EditorContent :editor="editor" />
    </div>
    <EinfuegenDialog
      v-if="einfuegen"
      :eintrag="einfuegen"
      :ziele="ziele.filter((ziel) => foto || ziel !== 'FOTO')"
      @uebernehmen="uebernehmen"
      @close="einfuegen = undefined"
    />
  </div>
</template>

<style lang="scss" scoped>
.maileditor :deep(.ProseMirror) {
  @apply px-5 py-4 leading-relaxed;
  min-height: 12em;

  &:focus {
    outline: none;
  }

  > * {
    @apply mb-3 mt-0;
  }

  h2 {
    @apply text-xl font-bold;
  }

  ul {
    @apply list-disc pl-5;
  }

  ol {
    @apply list-decimal pl-5;
  }

  li p {
    @apply mb-1;
  }

  .link {
    @apply text-primary-700 underline dark:text-primary-400;
  }

  .platzhalter {
    @apply whitespace-nowrap rounded-md bg-primary-100 px-2 py-0.5 font-medium text-primary-800 dark:bg-primary-900 dark:text-primary-200;
  }

  .angaben {
    @apply rounded-lg border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-800 dark:bg-primary-950;
  }

  .angabe {
    @apply grid gap-x-3;
    grid-template-columns: minmax(0, 1fr) minmax(0, 4fr);

    > :first-child {
      @apply text-gray-600 dark:text-gray-400;
    }

    > :last-child {
      @apply font-semibold;
    }
  }

  [data-hinweis]::before {
    @apply pointer-events-none float-left h-0 font-normal text-gray-600 dark:text-gray-400;
    content: attr(data-hinweis);
  }

  .schaltflaeche span {
    @apply inline-block cursor-pointer rounded-lg px-4 py-2.5 font-semibold text-white;
    background-color: var(--mailfarbe);
  }

  img {
    @apply max-w-full rounded-lg;
  }

  .baustein {
    @apply rounded-lg border border-dashed border-gray-400 px-4 py-3 text-gray-600 dark:border-gray-600 dark:text-gray-400;
  }

  .ProseMirror-selectednode {
    @apply rounded-lg outline-none;

    &:not(.schaltflaeche),
    &.schaltflaeche span {
      @apply ring-2 ring-primary-300 ring-offset-2 dark:ring-offset-gray-900;
    }
  }
}

@media (max-width: 767px) {
  .maileditor :deep(.ProseMirror) {
    @apply px-3;

    .angabe {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    }
  }
}
</style>
