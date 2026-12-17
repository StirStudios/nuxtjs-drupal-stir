// A site plugin that takes a moment when a page finishes, registered before the
// layer's. Shared UI must not change in two steps around it.
export default defineNuxtPlugin({
  enforce: 'pre',
  setup(nuxtApp) {
    nuxtApp.hook('page:finish', () => new Promise<void>(resolve => setTimeout(resolve, 60)))
  },
})
