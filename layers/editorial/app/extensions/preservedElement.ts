import { Node, mergeAttributes } from '@tiptap/core'

type ElementAttributes = Record<string, string>

function readAttributes(element: Element): ElementAttributes {
  return Object.fromEntries(
    Array.from(element.attributes, ({ name, value }) => [name, value]),
  )
}

/**
 * An element Drupal renders itself: the editor shows a labelled placeholder
 * and saves the element back with every attribute it came with.
 */
export function createPreservedElement(options: {
  name: string
  tag: string
  label: (attributes: ElementAttributes) => string
}) {
  return Node.create({
    name: options.name,
    group: 'block',
    atom: true,
    selectable: true,
    draggable: true,

    parseHTML() {
      return [{ tag: options.tag }]
    },

    addAttributes() {
      return {
        preservedAttributes: {
          default: {},
          parseHTML: readAttributes,
          rendered: false,
        },
      }
    },

    renderHTML({ node, HTMLAttributes }) {
      return [
        options.tag,
        mergeAttributes(node.attrs.preservedAttributes, HTMLAttributes),
        '\u00a0',
      ]
    },

    addNodeView() {
      return ({ node }) => {
        const dom = document.createElement('div')
        const label = document.createElement('span')
        const description = document.createElement('span')

        dom.className = 'admin-editor-media-placeholder'
        dom.contentEditable = 'false'
        dom.dataset[`${options.name}Placeholder`] = 'true'
        dom.setAttribute('role', 'note')

        label.className = 'admin-editor-media-placeholder-label'
        label.textContent = options.label(node.attrs.preservedAttributes)

        description.className = 'admin-editor-media-placeholder-description'
        description.textContent = 'Preserved from Drupal and restored after saving.'

        dom.append(label, description)

        return { dom }
      }
    },
  })
}
