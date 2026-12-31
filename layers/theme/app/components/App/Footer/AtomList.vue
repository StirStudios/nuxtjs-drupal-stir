<script setup lang="ts">
import type { SocialIcon } from '#stir/types'
import type { AppContextSiteInfo } from '#stir/composables/useAppContext'
import type { FooterAtom, FooterConfig } from '#stir/utils/footer'

const STIR_STUDIOS_WEBSITE = 'https://www.stirstudiosdesign.com'

const props = defineProps<{
  atoms: FooterAtom[]
  config: FooterConfig
  menuItems: { label: string; to: string }[]
  siteInfo?: AppContextSiteInfo
  socialIcons: SocialIcon[]
  showLogo: boolean
  showCopyright: boolean
  showPoweredBy: boolean
  toMail?: string
  year: number
}>()

// Drupal's footer menu form, sent only to people who may change it.
const { data: footerMenuEditLink } = useMenuEditLink('footer')

const footerMenu = computed(() => ({
  'aria-label': 'Footer Navigation',
  'items': props.menuItems,
  'ui': { list: props.config.menuList, item: props.config.menuItem, link: props.config.footerLinks },
  'variant': 'link' as const,
}))
</script>

<template>
  <template v-for="atom in atoms" :key="atom">
    <template v-if="atom === 'logo'">
      <LazyAppLogo
        v-if="showLogo"
        :add-classes="config.logo || config.logoFromTheme"
      />
      <span v-else>
        {{ siteInfo?.name }}
      </span>
    </template>

    <template v-else-if="atom === 'menu' && menuItems.length">
      <!-- For editors the menu gets its own box, so the tab outlines the menu
           alone, not the copyright and logo beside it. -->
      <div v-if="footerMenuEditLink" :class="config.menu">
        <LazyUNavigationMenu v-bind="footerMenu" />
        <EditLink full-edit-label="Edit menu" :link="footerMenuEditLink" />
      </div>
      <LazyUNavigationMenu v-else v-bind="footerMenu" :class="config.menu" />
    </template>

    <div
      v-else-if="atom === 'socials'"
      :class="config.socials"
    >
      <LazyIconsSocial
        v-for="(icon, index) in socialIcons"
        :key="String(icon.url || icon.title || index)"
        v-bind="icon"
        :class="config.socialIcon"
      />
    </div>

    <p
      v-else-if="atom === 'slogan'"
      :class="config.slogan"
    >
      {{ siteInfo?.slogan }}
    </p>

    <ULink
      v-else-if="atom === 'email' && toMail"
      :class="config.email"
      :inactive-class="config.footerInlineLinks"
      raw
      target="_blank"
      :to="toMail"
    >
      {{ siteInfo?.mail }}
    </ULink>

    <p
      v-else-if="atom === 'legal'"
      :class="config.copyright"
    >
      <template v-if="showCopyright && siteInfo?.name">
        © {{ siteInfo.name }} {{ year }}. All Rights Reserved.
        <template v-if="config.rights">
          <br>
          {{ config.rights }}
        </template>
        <template v-if="showPoweredBy">
          <br>
        </template>
      </template>
      <template v-if="showPoweredBy">
        Website created &amp; powered by
        <ULink
            :inactive-class="config.footerInlineLinks"
            raw
            target="_blank"
            :to="STIR_STUDIOS_WEBSITE"
        >
          StirStudios
        </ULink>
      </template>
    </p>

    <p
      v-else-if="atom === 'copyright'"
      :class="config.copyright"
    >
      © {{ siteInfo?.name }} {{ year }}. All Rights Reserved.
      <template v-if="config.rights">
        <br>
        {{ config.rights }}
      </template>
    </p>

    <p
      v-else-if="atom === 'poweredBy'"
      :class="config.poweredBy"
    >
      Website created &amp; powered by
      <ULink
        :inactive-class="config.footerInlineLinks"
        raw
        target="_blank"
        :to="STIR_STUDIOS_WEBSITE"
      >
        StirStudios
      </ULink>
    </p>
  </template>
</template>
