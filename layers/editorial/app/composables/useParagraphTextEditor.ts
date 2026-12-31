import { ref, watch, type Ref } from 'vue'
import { Node, mergeAttributes } from '@tiptap/core'
import type { Editor } from '@tiptap/vue-3'
import Heading from '@tiptap/extension-heading'
import BulletList from '@tiptap/extension-bullet-list'
import OrderedList from '@tiptap/extension-ordered-list'
import ListItem from '@tiptap/extension-list-item'
import Link from '@tiptap/extension-link'
import { DrupalMedia } from '../extensions/DrupalMedia'
import { StirCta } from '../extensions/StirCta'

/** Drupal's entity-link attributes, kept while a link's target is unchanged. */
export const DRUPAL_LINK_ATTRIBUTES = ['data-entity-type', 'data-entity-uuid', 'data-entity-substitution', 'data-entity-metadata'] as const

/**
 * Links keep exactly the attributes they were stored with: TipTap's Link
 * otherwise adds target="_blank" and a rel to every link, untouched ones
 * included, and drops Drupal's data-entity-* attributes, and both would be
 * saved.
 */
export const ParagraphTextLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...Object.fromEntries(DRUPAL_LINK_ATTRIBUTES.map(name => [name, {
        default: null,
        parseHTML: (element: Element) => element.getAttribute(name),
      }])),
    }
  },
}).configure({ openOnClick: false, HTMLAttributes: { target: null, rel: null, class: null } })

/**
 * The attributes for an applied link: Drupal's entity-link attributes stay
 * while the target is unchanged and are cleared when it changes.
 */
export function linkAttributes(href: string, previous: string | undefined): { href: string } {
  if (href === previous) return { href }

  return { href, ...Object.fromEntries(DRUPAL_LINK_ATTRIBUTES.map(name => [name, null])) } as { href: string }
}

/** The editor's StarterKit options; its own Link is replaced by the one above. */
export const paragraphTextStarterKit = {
  trailingNode: false,
  heading: false,
  bulletList: false,
  orderedList: false,
  listItem: false,
  link: false,
} as const

export function useParagraphTextEditor(sourceText: Ref<string>) {
  const adminTooltipUi = {
    content: 'admin-ui-scope admin-ui-tooltip-content',
    arrow: 'admin-ui-tooltip-arrow',
  }
  const withTooltip = (text: string) => ({ text, ui: adminTooltipUi })

  const HeadingWithClass = Heading.extend({
    addAttributes() {
      return {
        level: {
          default: 1,
          rendered: false,
        },
        class: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('class'),
        },
      }
    },
  })

  const BulletListWithClass = BulletList.extend({
    addAttributes() {
      return {
        class: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('class'),
        },
      }
    },
  })

  const OrderedListWithClass = OrderedList.extend({
    addAttributes() {
      return {
        start: {
          default: 1,
          parseHTML: (element: Element) => {
            return element.hasAttribute('start')
              ? Number.parseInt(element.getAttribute('start') || '', 10)
              : 1
          },
        },
        type: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('type'),
        },
        class: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('class'),
        },
      }
    },
  })

  const ListItemWithAttributes = ListItem.extend({
    addAttributes() {
      return {
        class: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('class'),
        },
        'data-list-item-id': {
          default: null,
          parseHTML: (element: Element) =>
            element.getAttribute('data-list-item-id'),
        },
      }
    },
  })

  const SectionNode = Node.create({
    name: 'section',
    group: 'block',
    content: 'block*',
    parseHTML() {
      return [{ tag: 'section' }]
    },
    addAttributes() {
      return {
        class: {
          default: null,
        },
      }
    },
    renderHTML({
      HTMLAttributes,
    }: {
      HTMLAttributes: Record<string, unknown>
    }) {
      return ['section', mergeAttributes(HTMLAttributes), 0]
    },
  })

  const DivNode = Node.create({
    name: 'div',
    group: 'block',
    content: 'block*',
    parseHTML() {
      return [{ tag: 'div' }]
    },
    addAttributes() {
      return {
        class: {
          default: null,
          parseHTML: (element: Element) => element.getAttribute('class'),
        },
      }
    },
    renderHTML({
      HTMLAttributes,
    }: {
      HTMLAttributes: Record<string, unknown>
    }) {
      return ['div', mergeAttributes(HTMLAttributes), 0]
    },
  })

  const editorValue = ref('')

  const richTextClass = 'admin-editor-prose max-w-none'
  const editorUi = { base: richTextClass }
  const extensions = [
    HeadingWithClass,
    BulletListWithClass,
    OrderedListWithClass,
    ListItemWithAttributes,
    DivNode,
    SectionNode,
    DrupalMedia,
    StirCta,
    ParagraphTextLink,
  ]

  const headingToolbarItems = [
    {
      kind: 'heading',
      level: 2,
      icon: 'i-lucide-heading-2',
      tooltip: withTooltip('Heading 2'),
    },
    {
      kind: 'heading',
      level: 3,
      icon: 'i-lucide-heading-3',
      tooltip: withTooltip('Heading 3'),
    },
    {
      kind: 'paragraph',
      icon: 'i-lucide-pilcrow',
      tooltip: withTooltip('Paragraph'),
    },
  ]

  const markToolbarItems = [
    {
      kind: 'mark',
      mark: 'bold',
      icon: 'i-lucide-bold',
      tooltip: withTooltip('Bold'),
    },
    {
      kind: 'mark',
      mark: 'italic',
      icon: 'i-lucide-italic',
      tooltip: withTooltip('Italic'),
    },
    {
      kind: 'mark',
      mark: 'underline',
      icon: 'i-lucide-underline',
      tooltip: withTooltip('Underline'),
    },
    {
      kind: 'mark',
      mark: 'strike',
      icon: 'i-lucide-strikethrough',
      tooltip: withTooltip('Strike'),
    },
    { kind: 'linkEdit', icon: 'i-lucide-link', tooltip: withTooltip('Link') },
    {
      kind: 'unlink',
      icon: 'i-lucide-link-2-off',
      tooltip: withTooltip('Remove link'),
    },
  ]

  const listToolbarItems = [
    {
      kind: 'bulletList',
      icon: 'i-lucide-list',
      tooltip: withTooltip('Bulleted list'),
    },
    {
      kind: 'orderedList',
      icon: 'i-lucide-list-ordered',
      tooltip: withTooltip('Numbered list'),
    },
    {
      kind: 'blockquote',
      icon: 'i-lucide-text-quote',
      tooltip: withTooltip('Quote'),
    },
    {
      kind: 'horizontalRule',
      icon: 'i-lucide-minus',
      tooltip: withTooltip('Divider'),
    },
  ]

  const fixedToolbarItems = [
    [
      { kind: 'undo', icon: 'i-lucide-undo', tooltip: withTooltip('Undo') },
      { kind: 'redo', icon: 'i-lucide-redo', tooltip: withTooltip('Redo') },
    ],
    headingToolbarItems,
    markToolbarItems,
    listToolbarItems,
  ]

  const bubbleToolbarItems = [markToolbarItems]

  const suggestionItems = [
    [
      { type: 'label', label: 'Text' },
      { kind: 'paragraph', label: 'Paragraph', icon: 'i-lucide-pilcrow' },
      {
        kind: 'heading',
        level: 2,
        label: 'Heading 2',
        icon: 'i-lucide-heading-2',
      },
      {
        kind: 'heading',
        level: 3,
        label: 'Heading 3',
        icon: 'i-lucide-heading-3',
      },
    ],
    [
      { type: 'label', label: 'Lists' },
      { kind: 'bulletList', label: 'Bulleted List', icon: 'i-lucide-list' },
      {
        kind: 'orderedList',
        label: 'Numbered List',
        icon: 'i-lucide-list-ordered',
      },
    ],
    [
      { type: 'label', label: 'Insert' },
      { kind: 'blockquote', label: 'Quote', icon: 'i-lucide-text-quote' },
      {
        kind: 'horizontalRule',
        label: 'Divider',
        icon: 'i-lucide-separator-horizontal',
      },
    ],
  ]

  // The link the editor's link button is changing; the panel shows while set.
  const linkRequest = ref<{ href: string } | null>(null)

  const customHandlers = {
    linkEdit: {
      canExecute: (editor: Editor) => editor.isEditable,
      execute: (editor: Editor) => {
        // Opens the link panel; the selection stays while it is open.
        linkRequest.value = { href: String(editor.getAttributes('link')?.href || '') }

        return editor.chain()
      },
      isActive: (editor: Editor) => editor.isActive('link'),
      isDisabled: undefined,
    },
    unlink: {
      canExecute: (editor: Editor) =>
        editor.can().chain().focus().extendMarkRange('link').unsetLink().run(),
      execute: (editor: Editor) =>
        editor.chain().focus().extendMarkRange('link').unsetLink(),
      isActive: () => false,
      isDisabled: (editor: Editor) => editor.isActive('link') === false,
    },
  }

  watch(
    sourceText,
    () => {
      syncEditorBuffers(sourceText.value)
    },
    { immediate: true },
  )

  function syncEditorBuffers(value: string): void {
    editorValue.value = value
  }

  return {
    bubbleToolbarItems,
    customHandlers,
    editorUi,
    editorValue,
    extensions,
    fixedToolbarItems,
    linkRequest,
    richTextClass,
    suggestionItems,
    syncEditorBuffers,
  }
}
