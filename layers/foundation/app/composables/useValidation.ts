import type { FormErrorEvent } from '@nuxt/ui'

/**
 * The part of Nuxt UI's error event this helper reads.
 *
 * FormErrorEvent is a real SubmitEvent, so narrowing to the errors keeps the
 * helper callable from tests without constructing a DOM event.
 */
type ValidationErrorEvent = Pick<FormErrorEvent, 'errors'>

type ToastLike = {
  add: (payload: {
    title: string
    description: string
    color: 'error'
  }) => void
}

type ValidationOptions = {
  showToast?: boolean
}

type ValidationField = {
  focus?: (focusOptions?: FocusOptions) => void
  scrollIntoView?: (scrollOptions?: ScrollIntoViewOptions) => void
  compareDocumentPosition?: (other: Node) => number
  getBoundingClientRect?: () => { top: number, bottom: number }
}

// Node.DOCUMENT_POSITION_FOLLOWING: the other node comes after this one.
const DOCUMENT_POSITION_FOLLOWING = 4

// A field already on screen is only focused. Scrolling it towards the centre
// would move the page while a sticky panel holding it stays put.
function isOnScreen(field: ValidationField): boolean {
  const box = field.getBoundingClientRect?.()

  return !!box && box.top >= 0 && box.bottom <= window.innerHeight
}

function comesBefore(field: ValidationField, other: ValidationField): boolean {
  return !!field.compareDocumentPosition
    && (field.compareDocumentPosition(other as Node) & DOCUMENT_POSITION_FOLLOWING) !== 0
}

export function handleValidationError(
  event: ValidationErrorEvent,
  validationContext: {
    isClient: boolean
    showToast?: boolean
    toast: ToastLike
    getElementById: (id: string) => ValidationField | null
    getElementByName?: (name: string) => ValidationField | null
  },
) {
  if (!validationContext.isClient || !event?.errors?.length) return

  // Nuxt UI lists errors in its own order, not the page's, so take the
  // invalid field that comes first on the page. It only carries an id for
  // errors it could bind to an input; others are found by name.
  const element = event.errors.reduce<ValidationField | null>((first, error) => {
    const field = (error.id ? validationContext.getElementById(error.id) : null)
      ?? (error.name ? validationContext.getElementByName?.(error.name) ?? null : null)

    return field && (!first || comesBefore(field, first)) ? field : first
  }, null)

  // Focusing jumps the page to the field; prevent that so the smooth scroll
  // below moves it instead.
  element?.focus?.({ preventScroll: true })
  if (element && !isOnScreen(element)) {
    element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  if (validationContext.showToast === false) return

  validationContext.toast.add({
    title: 'Form Incomplete',
    description: 'Some required fields are missing or incorrect.',
    color: 'error',
  })
}

const OPTION = '[role="radio"], [role="checkbox"]'

// The control to focus in a field group, such as a radio group: its chosen
// option, or the first one, as arrow-key navigation expects.
function groupOption(group: Element | null | undefined): HTMLElement | null {
  return group?.querySelector<HTMLElement>('[aria-checked="true"], input:checked')
    ?? group?.querySelector<HTMLElement>(`${OPTION}, input:not([type="hidden"]):not([aria-hidden="true"])`)
    ?? null
}

// A field group renders a fieldset that has no id, only aria-describedby
// pointing at its error.
function findById(scope: Document | ShadowRoot, id: string): HTMLElement | null {
  return scope.getElementById(id)
    ?? groupOption(scope.querySelector(`[aria-describedby~="${CSS.escape(`${id}-error`)}"]`))
}

// A field Nuxt UI could not bind to the form, such as a radio group, reports
// its error by name only. Its named input is then a hidden copy inside the
// group, so focus the group's option instead.
function findByName(scope: Document | ShadowRoot, name: string): HTMLElement | null {
  const field = scope.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)

  if (!field || field.getAttribute('aria-hidden') !== 'true') return field

  return groupOption(field.closest('[role="radiogroup"], [role="group"], fieldset') ?? field.parentElement)
}

export function useValidation(options: ValidationOptions = {}) {
  const toast = useToast()
  const instance = getCurrentInstance()

  const onError = (event: ValidationErrorEvent) => {
    // A form inside a shadow DOM, such as an embedded widget, is out of
    // document's reach, so look its fields up from the form's own root.
    // Nuxt UI's error event is a copy without the form as its target.
    const root = (instance?.proxy?.$el as Node | null | undefined)?.getRootNode?.()
    const scope = root instanceof ShadowRoot ? root : document

    // Nuxt UI disables the fields while it validates and emits this error
    // before enabling them again. A disabled field cannot take focus, so wait
    // for the render that enables it.
    setTimeout(() => {
      handleValidationError(event, {
        isClient: import.meta.client,
        showToast: options.showToast,
        toast,
        getElementById: id => findById(scope, id),
        getElementByName: name => findByName(scope, name),
      })
    })
  }

  return { onError }
}
