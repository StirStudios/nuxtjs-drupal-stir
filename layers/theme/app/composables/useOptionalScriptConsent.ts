import { computed, type ComputedRef } from 'vue'

export type OptionalScriptConsent = {
  allowsNonEssential: ComputedRef<boolean>
  /** Announces an embed to the privacy notice; returns its cleanup. */
  registerEmbed?: () => () => void
}

const allowAllScripts = computed(() => true)

export function useOptionalScriptConsent() {
  const nuxtApp = useNuxtApp()

  return nuxtApp.$stirScriptConsent ?? {
    allowsNonEssential: allowAllScripts,
  }
}

declare module '#app' {
  interface NuxtApp {
    $stirScriptConsent?: OptionalScriptConsent
  }
}
