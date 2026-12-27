// Nuxt lists a page's script files up front, so the browser need not find them
// in waves, each waiting for the last. Asked for straight away they delay the
// first paint and the main image, so they wait in a template, as Nuxt's own
// prefetch hints do, until the page has painted. The script follows the
// stylesheet, so it runs once the CSS has loaded.
const activate = 'requestAnimationFrame(()=>setTimeout(()=>document.head.append(document.getElementById("stir-script-preloads").content)))'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html) => {
    const links: string[] = []

    html.head = html.head.map(chunk => chunk.replace(/<link rel="modulepreload"[^>]*>/g, (link) => {
      links.push(link.replace('<link', '<link fetchpriority="low"'))

      return ''
    }))

    if (links.length) html.head.push(`<template id="stir-script-preloads">${links.join('')}</template><script>${activate}</script>`)
  })
})
