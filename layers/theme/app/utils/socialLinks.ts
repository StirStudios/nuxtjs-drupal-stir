import { ELEMENT_NODE, TEXT_NODE, parse, renderSync, walkSync } from 'ultrahtml'
import type { ElementNode, Node } from 'ultrahtml'

/** Platforms whose links get their icon, with the names shown to people. */
export const SOCIAL_PLATFORMS = {
  facebook: 'Facebook',
  imdb: 'IMDb',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  tiktok: 'TikTok',
  vimeo: 'Vimeo',
  x: 'X',
  youtube: 'YouTube',
} as const

export type SocialPlatform = keyof typeof SOCIAL_PLATFORMS

// Exact hosts only, so a lookalike domain gets no icon.
const HOSTS: Record<string, SocialPlatform> = {
  'facebook.com': 'facebook',
  'fb.com': 'facebook',
  'imdb.com': 'imdb',
  'instagram.com': 'instagram',
  'linkedin.com': 'linkedin',
  'pinterest.com': 'pinterest',
  'tiktok.com': 'tiktok',
  'twitter.com': 'x',
  'player.vimeo.com': 'vimeo',
  'vimeo.com': 'vimeo',
  'x.com': 'x',
  'youtu.be': 'youtube',
  'youtube.com': 'youtube',
}

/** The platform an address belongs to, or null for any other site. */
export function socialPlatform(href: string | null | undefined): SocialPlatform | null {
  if (!href) return null

  try {
    const url = new URL(href)

    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

    return HOSTS[url.hostname.toLowerCase().replace(/^(www|m)\./, '')] ?? null
  }
  catch {
    return null
  }
}

function textOf(node: Node): string {
  if (node.type === TEXT_NODE) return node.value
  return 'children' in node ? (node.children as Node[]).map(textOf).join('') : ''
}

function hasImage(node: Node): boolean {
  return node.type === ELEMENT_NODE
    && ((node as ElementNode).name === 'img' || (node as ElementNode).children.some(hasImage))
}

/**
 * Marks rich-text links to social platforms so CSS draws the platform's icon
 * beside them. The icon is decorative; when the link text does not name the
 * platform (a bare "@handle"), a visually hidden name is added for screen
 * readers. Links around an image are left alone.
 */
export function markSocialLinks(html: string): string {
  if (!/href=["']https?:\/\/(?:www\.|m\.)?(?:facebook|fb|imdb|instagram|linkedin|pinterest|tiktok|twitter|x|youtu|youtube|vimeo|player\.vimeo)\./i.test(html)) {
    return html
  }

  const fragment = parse(html)

  walkSync(fragment, (node) => {
    if (node.type !== ELEMENT_NODE || (node as ElementNode).name !== 'a') return
    const link = node as ElementNode
    const platform = socialPlatform(link.attributes.href)

    if (!platform || hasImage(link)) return

    const name = SOCIAL_PLATFORMS[platform]

    link.attributes.class = [link.attributes.class, 'stir-social-link', `stir-social-link-${platform}`]
      .filter(Boolean).join(' ')

    if (!textOf(link).toLowerCase().includes(name.toLowerCase())) {
      link.children.push(...parse(`<span class="sr-only"> (${name})</span>`).children)
    }
  })

  return renderSync(fragment)
}
