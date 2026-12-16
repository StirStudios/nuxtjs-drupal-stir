// Two centred heroes of different heights, drawn outside the page by app.vue.
export default defineAppConfig({
  stirTheme: {
    routeHero: {
      routes: [
        { path: '/short-hero', title: 'Short', description: 'One line.', variant: 'cover' },
        { path: '/tall-hero', title: 'Tall', description: 'A much longer introduction. '.repeat(60), variant: 'cover' },
      ],
    },
  },
})
