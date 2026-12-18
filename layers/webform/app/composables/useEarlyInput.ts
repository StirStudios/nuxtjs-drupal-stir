/**
 * Hands over what a visitor typed into a server-rendered text control before
 * its field woke. Vue resets the control to the form's state as it hydrates,
 * so call this in setup, before that happens. Vue points a component's vnode
 * at the server element only while hydrating, so it does nothing otherwise.
 */
export function useEarlyInput(adopt: (value: string) => void): void {
  const element = getCurrentInstance()?.vnode.el

  if (!(import.meta.client && element instanceof Element)) return

  const control = element.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')

  if (control && control.value !== control.defaultValue) adopt(control.value)
}
