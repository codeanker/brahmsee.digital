<script setup lang="ts">
import { Document } from '@tiptap/extension-document'
import { Highlight } from '@tiptap/extension-highlight'
import { Link } from '@tiptap/extension-link'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { StarterKit } from '@tiptap/starter-kit'
import { Editor, EditorContent } from '@tiptap/vue-3'
import { useVModel } from '@vueuse/core'
import { watch } from 'vue'

import { useFeldId } from '../../composables/useFeldId'
import useValidationModel from '../../composables/useValidationModel'

import BasicEditorMenu from './components/BasicEditorMenu.vue'
import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = withDefaults(
  defineProps<
    BasicInputDefaultProps<string> & {
      disableValidation?: boolean
      /** Niedrigeres Feld für kurze Texte */
      compact?: boolean
      /** Mit Auswahl der Überschrift, Hervorheben und Rückgängig, für lange Texte */
      ausfuehrlich?: boolean
    }
  >(),
  {
    autocapitalize: 'off',
    inputClass: '',
    disableValidation: false,
  }
)
const emit = defineEmits<{
  'update:modelValue': [string | undefined]
  focus: []
  blur: []
}>()
const { model, errorMessage, feldId } = props.disableValidation
  ? {
      model: useVModel(props, 'modelValue', emit),
      errorMessage: undefined,
      feldId: useFeldId(props),
    }
  : useValidationModel(props, emit)

const editor = new Editor({
  extensions: [
    StarterKit,
    Document,
    Paragraph,
    Text,
    Highlight.configure({
      HTMLAttributes: {
        class: 'highlight',
      },
    }),
    Link.configure({
      protocols: ['https', 'http', 'mailto', 'tel'],
      linkOnPaste: true,
      HTMLAttributes: {
        class: 'link',
      },
    }),
  ],
  content: props.modelValue,
  editorProps: {
    attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': props.label ?? 'Text' },
  },
  onUpdate: () => {
    model.value = editor.getHTML()
  },
})

watch(
  () => props.modelValue,
  (value) => {
    const isSame = editor.getHTML() === value
    if (isSame) {
      return
    }
    editor.commands.setContent(value || '', false)
  },
  {
    immediate: true,
  }
)
</script>

<template>
  <BasicFormGroup
    :id="feldId"
    :name="name"
    :label="label"
    :required="required"
    :error-message="errorMessage"
  >
    <div
      v-if="editor"
      class="rounded-md border border-gray-300 dark:border-gray-700 dark:bg-dark-secondary"
    >
      <BasicEditorMenu
        :editor="editor"
        :compact="compact"
        :ausfuehrlich="ausfuehrlich"
      />
      <div
        class="p-2"
        :class="{ compact, ausfuehrlich }"
      >
        <EditorContent :editor="editor" />
      </div>
    </div>
  </BasicFormGroup>
</template>

<style lang="scss" scoped>
:deep(.ProseMirror) {
  padding: 0.4em 0.66em;
  min-height: 5.5em;
  word-break: auto-phrase;

  &:focus,
  &:focus-visible {
    outline: none;
  }

  ol {
    @apply list-decimal;
  }
  ul {
    @apply list-disc;
  }

  ol,
  ul {
    @apply pl-4;
  }

  h2 {
    @apply mb-1 text-xl font-semibold;
  }

  h3 {
    @apply mb-1 text-lg font-semibold;
  }

  .highlight {
    @apply bg-primary-100 p-0.5 rounded-sm text-primary-800;
  }

  .link {
    @apply text-primary-600 underline cursor-pointer;
  }
}

.ausfuehrlich :deep(.ProseMirror) {
  min-height: 16em;
}

.compact :deep(.ProseMirror) {
  min-height: 3.5em;
}
</style>
