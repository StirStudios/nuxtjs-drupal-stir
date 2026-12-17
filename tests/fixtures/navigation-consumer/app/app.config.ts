// Centred heroes of different heights, drawn outside the page by app.vue.
export default defineAppConfig({
  stirTheme: {
    routeHero: {
      // These come from the route; other Drupal pages draw their own.
      routes: [
        { path: '/short-hero', title: 'Short', description: 'One line.', variant: 'cover' },
        { path: '/tall-hero', title: 'Tall', description: 'A much longer introduction. '.repeat(60), variant: 'cover' },
        { path: '/nuxt-page', title: 'Nuxt page', description: 'A page Drupal does not render.', variant: 'cover' },
        { path: '/other-hero', title: 'Other', description: 'Another line. '.repeat(20), variant: 'cover' },
      ],
    },
  },
})
