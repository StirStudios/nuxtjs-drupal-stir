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
    getFirstInvalid?: () => ValidationField | null
  },
) {
  if (!validationContext.isClient || !event?.errors?.length) return

  // Nuxt UI lists errors in its own order, not the page's, so take the
  // invalid field that comes first on the page. It only carries an id for
  // errors it could bind to an input; others are found by name. A checkbox
  // group has neither, only its aria-invalid state.
  const element = event.errors.reduce<ValidationField | null>((first, error) => {
    const field = (error.id ? validationContext.getElementById(error.id) : null)
      ?? (error.name ? validationContext.getElementByName?.(error.name) ?? null : null)

    return field && (!first || comesBefore(field, first)) ? field : first
  }, validationContext.getFirstInvalid?.() ?? null)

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
// option, or the first one, as arrow-key navigation expects. A disabled option
// cannot take focus, so it is used only to scroll to a group with no other.
function groupOption(group: Element | null | undefined): HTMLElement | null {
  const options = [...group?.querySelectorAll<HTMLElement>(
    `${OPTION}, input:not([type="hidden"]):not([aria-hidden="true"])`,
  ) ?? []]
  const enabled = options.filter(option => !option.matches(':disabled'))

  return enabled.find(option => option.matches('[aria-checked="true"], :checked'))
    ?? enabled[0]
    ?? options[0]
    ?? null
}

// The form's first visible field marked invalid, or its option when the mark
// is on a field group.
function findFirstInvalid(form: Element): HTMLElement | null {
  const field = [...form.querySelectorAll<HTMLElement>('[aria-invalid="true"]:not([aria-hidden="true"])')]
    .find(element => element.checkVisibility?.() ?? true)

  return field?.matches('fieldset, [role="group"], [role="radiogroup"]')
    ? groupOption(field)
    : field ?? null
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
    const element = instance?.proxy?.$el as Node | null | undefined
    const root = element?.getRootNode?.()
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
        getFirstInvalid: () => element instanceof Element ? findFirstInvalid(element) : null,
      })
    })
  }

  return { onError }
}
