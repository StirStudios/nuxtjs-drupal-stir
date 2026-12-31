import { describe, expect, it } from 'vitest'
import { markSocialLinks, socialPlatform } from '../../layers/theme/app/utils/socialLinks'

describe('social links in rich text', () => {
  it('recognises platforms by exact host only', () => {
    expect(socialPlatform('https://www.instagram.com/someone')).toBe('instagram')
    expect(socialPlatform('https://youtu.be/abc')).toBe('youtube')
    expect(socialPlatform('https://m.youtube.com/watch?v=abc')).toBe('youtube')
    expect(socialPlatform('https://twitter.com/someone')).toBe('x')
    expect(socialPlatform('https://vimeo.com/123')).toBe('vimeo')
    expect(socialPlatform('https://player.vimeo.com/video/123')).toBe('vimeo')
    expect(socialPlatform('https://instagram.com.example.com/x')).toBeNull()
    expect(socialPlatform('https://notinstagram.com/x')).toBeNull()
    expect(socialPlatform('https://example.com')).toBeNull()
    expect(socialPlatform('javascript:alert(1)')).toBeNull()
  })

  it('marks a bare handle and names the platform for screen readers', () => {
    expect(markSocialLinks('<p><a href="https://www.instagram.com/someone">@someone</a></p>'))
      .toBe('<p><a href="https://www.instagram.com/someone" class="stir-social-link stir-social-link-instagram">@someone<span class="sr-only"> (Instagram)</span></a></p>')
  })

  it('adds no hidden name when the text already says it, and keeps existing classes', () => {
    expect(markSocialLinks('<a class="button" href="https://youtube.com/@band">Our YouTube channel</a>'))
      .toBe('<a class="button stir-social-link stir-social-link-youtube" href="https://youtube.com/@band">Our YouTube channel</a>')
  })

  it('leaves image links and other sites alone', () => {
    const html = '<a href="https://instagram.com/x"><img src="/a.jpg" alt="A"></a><a href="https://example.com">Site</a>'

    expect(markSocialLinks(html)).toBe(html)
  })
})
