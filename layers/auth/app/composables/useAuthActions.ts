import { getFetchErrorCode, getFetchErrorMessage } from '../utils/fetchError'
import { useAuthApi } from './auth/useAuthApi'
import { useAuthSession } from './useAuthSession'

export function useAuthActions() {
  const authApi = useAuthApi()
  const session = useAuthSession()
  const nuxtApp = useNuxtApp()
  const refreshAppContext = () => {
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
