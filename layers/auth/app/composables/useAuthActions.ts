import { getFetchErrorCode, getFetchErrorMessage } from '../utils/fetchError'
import { useAuthApi } from './auth/useAuthApi'
import { useAuthSession } from './useAuthSession'

export function useAuthActions() {
  const authApi = useAuthApi()
  const session = useAuthSession()
  const nuxtApp = useNuxtApp()
  // Loaded data still describes the previous account: ask for the app context
  // again, and drop what kept Drupal pages say about who is looking.
  const refreshAccountData = () => {
    const { data } = nuxtApp.payload
    const contextKeys: string[] = []

    for (const key of Object.keys(data)) {
      if (key.startsWith('app-context:')) contextKeys.push(key)
      else if (key.startsWith('page:') && data[key]) {
        data[key] = { ...data[key], current_user: null, local_tasks: null }
      }
    }

    clearNuxtData(contextKeys)
    return refreshNuxtData(contextKeys)
  }

  const login = async (payload: {
    identifier: string
    password: string
    turnstile_response?: string
  }) => {
    const response = await authApi.login(payload)

    await session.fetchSession({ force: true })
    await refreshAccountData()

    return {
      response,
      loggedIn: session.loggedIn.value,
    }
  }

  const logout = async () => {
    try {
      await authApi.logout()
    } finally {
      session.clearSession()
      await refreshAccountData()
    }
  }

  return {
    login,
    logout,
    register: authApi.register,
    requestPasswordReset: authApi.requestPasswordReset,
    resetPassword: authApi.resetPassword,
    validatePasswordReset: authApi.validatePasswordReset,
    resendVerification: authApi.resendVerification,
    getFetchErrorMessage,
    getFetchErrorCode,
  }
}
