import type { AuthThemeConfig } from '../types/theme'

/** The site's `stirTheme.auth` settings. */
export function useAuthTheme(): ComputedRef<AuthThemeConfig> {
  const appConfig = useAppConfig()

  return computed(() => (appConfig.stirTheme as { auth?: AuthThemeConfig } | undefined)?.auth ?? {})
}
