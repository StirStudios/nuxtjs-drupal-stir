<script setup lang="ts">
// The studio side of the default auth layout: the Stir sphere turning slowly
// over a warm gradient, with the site's name. Dark in both colour modes, so
// its white text always reads.
// Site config's plugin stays out of the browser, so the server passes the name
// on, under the key useStirSiteName() shares (the auth layer runs without SEO).
const siteName = useState('stir-site-name', () =>
  import.meta.server
    ? useSiteConfig().name
    : (window as { __NUXT_SITE_CONFIG__?: { name?: string } }).__NUXT_SITE_CONFIG__?.name,
)
</script>

<template>
  <div
    aria-hidden="true"
    class="auth-studio relative isolate hidden flex-col justify-between overflow-hidden bg-zinc-900 p-12 text-left text-white lg:flex"
  >
    <span class="auth-studio-sphere absolute top-1/2 left-1/2 -z-10 aspect-square w-[115%] -translate-1/2 bg-white opacity-[0.16]" />
    <span class="auth-studio-sphere auth-studio-ring absolute -right-1/5 -bottom-1/4 -z-10 aspect-square w-[70%] bg-white opacity-10" />
    <p class="mb-0 text-sm font-medium">StirStudios</p>
    <div>
      <p v-if="siteName" class="mb-2 text-5xl leading-tight font-semibold tracking-tight text-balance">{{ siteName }}</p>
      <p class="mb-0">Website administration</p>
    </div>
  </div>
</template>

<style scoped>
.auth-studio::before {
  position: absolute;
  z-index: -20;
  inset: -25%;
  content: '';
  opacity: 0.55;
  background:
    radial-gradient(closest-side at 25% 30%, rgb(242 106 0 / 55%), transparent),
    radial-gradient(closest-side at 75% 70%, rgb(255 32 86 / 45%), transparent),
    radial-gradient(closest-side at 70% 20%, rgb(255 185 0 / 30%), transparent),
    radial-gradient(closest-side at 20% 80%, rgb(142 81 255 / 25%), transparent);
  filter: blur(60px) saturate(1.2);
}

.auth-studio-sphere {
  mask: url('../../assets/svg/sphere_logo_icon.svg') center / contain no-repeat;
  animation: auth-studio-turn 90s linear infinite;
}

.auth-studio-ring {
  mask-image: url('../../assets/svg/sphere_ring.svg');
  animation-duration: 140s;
  animation-direction: reverse;
}

@media (prefers-reduced-motion: reduce) {
  .auth-studio-sphere {
    animation: none;
  }
}

@keyframes auth-studio-turn {
  to {
    rotate: 360deg;
  }
}
</style>
