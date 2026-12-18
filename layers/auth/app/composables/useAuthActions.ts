import { getFetchErrorCode, getFetchErrorMessage } from '../utils/fetchError'
import { useAuthApi } from './auth/useAuthApi'
import { useAuthSession } from './useAuthSession'

export function useAuthActions() {
  const authApi = useAuthApi()
  const session = useAuthSession()
  const nuxtApp = useNuxtApp()
  // Nuxt-built pages keep the last Drupal page, so its answer about the
  // previous account would outlive a sign-in or sign-out.
  const forgetPageAccount = () => {
    const { data } = nuxtApp.payload

    for (const key of Object.keys(data)) {
      if (key.startsWith('page:') && data[key]) {
        data[key] = { ...data[key], current_user: null, local_tasks: null }
      }
    }
  }
  const refreshAppContext = () => {
    forgetPageAccount()
    const keys = Object.keys(nuxtApp.payload.data).filter(key => key.startsWith('app-context:'))

    clearNuxtData(keys)
    return refreshNuxtData(keys)
  }

  const login = async (payload: {
    identifier: string
    password: string
    turnstile_response?: string
  }) => {
    const response = await authApi.login(payload)

    await session.fetchSession({ force: true })
    await refreshAppContext()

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
      await refreshAppContext()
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
