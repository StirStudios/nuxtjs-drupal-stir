// Nuxt lists a page's script files up front, so the browser need not find them
// in waves, each waiting for the last. Asked for straight away they delay the
// first paint and the main image, so they wait in a template, as Nuxt's own
// prefetch hints do, until the browser reports the paint. A timer after the next
// frame can beat the paint, and over a fast connection the scripts then finish
// before it.
const activate = 'new PerformanceObserver((_,o)=>{o.disconnect();document.head.append(document.getElementById("stir-script-preloads").content)}).observe({type:"paint",buffered:true})'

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
