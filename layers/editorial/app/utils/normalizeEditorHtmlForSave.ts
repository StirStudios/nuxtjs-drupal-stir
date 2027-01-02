function stripTrailingEmptyParagraphs(value: string): string {
  return value
    .replace(/(?:\s*<p>(?:\s|&nbsp;|<br\s*\/?>|\u00a0)*<\/p>\s*)+$/gi, '')
    .trim()
}

function unwrapSimpleListItemParagraphs(value: string): string {
  if (import.meta.client === false) return value

  const template = document.createElement('template')

  template.innerHTML = value

  const listItems = template.content.querySelectorAll('li')

  for (const listItem of listItems) {
    const elementChildren = Array.from(listItem.children)

    if (elementChildren.length !== 1) continue

    const onlyChild = elementChildren[0]!

    if (onlyChild.tagName !== 'P') continue
    if (onlyChild.attributes.length > 0) continue

    while (onlyChild.firstChild) {
      listItem.insertBefore(onlyChild.firstChild, onlyChild)
    }

    onlyChild.remove()
  }

  return template.innerHTML
}

/**
 * Nuxt UI's editor saves a divider inside a marked div. Loaded again, that div
 * counts as a container and gets another one around it on every save, so a
 * divider is saved as the plain <hr> it was, without the divs already added.
 */
function unwrapDividers(value: string): string {
  if (import.meta.client === false || value.includes('data-type="horizontalRule"') === false) return value

  const template = document.createElement('template')

  template.innerHTML = value

  for (const divider of template.content.querySelectorAll('div[data-type="horizontalRule"]')) {
    let wrapper: Element = divider

    while (
      wrapper.parentElement?.tagName === 'DIV'
      && wrapper.parentElement.attributes.length === 0
      && wrapper.parentElement.childNodes.length === 1
    ) wrapper = wrapper.parentElement

    wrapper.replaceWith(document.createElement('hr'))
  }

  return template.innerHTML
}

export function normalizeEditorHtmlForSave(value: string): string {
  return unwrapDividers(unwrapSimpleListItemParagraphs(stripTrailingEmptyParagraphs(value)))
}
