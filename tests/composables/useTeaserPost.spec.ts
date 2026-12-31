import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useTeaserPost } from '../../layers/theme/app/composables/useTeaserPost'

describe('useTeaserPost', () => {
  beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({
      public: {
        drupalCe: {
          drupalBaseUrl: 'https://cms.example',
        },
      },
    }))
  })

  it('normalizes shared teaser images for Nuxt Image delivery', () => {
    const { post } = useTeaserPost({
      media: {
        src: 'https://cms.example/styles/card/poster.webp',
        srcset: 'https://cms.example/styles/card/poster.webp 400w',
        originalSrc: 'https://cms.example/files/poster.jpg?v=42-1710000000-123456',
        deliveryProfile: 'card',
        width: 1920,
        height: 1080,
      },
    })

    expect(post.value.image).toMatchObject({
      src: 'https://cms.example/files/poster.jpg?v=42-1710000000-123456',
      width: 1920,
      height: 1080,
    })
    expect(post.value.image).not.toHaveProperty('originalSrc')
    expect(post.value.image).not.toHaveProperty('deliveryProfile')
    expect(post.value.image).not.toHaveProperty('sizes')
  })

  it('prefixes relative Drupal teaser image paths', () => {
    const { post } = useTeaserPost({
      media: {
        src: '/sites/default/files/poster.jpg',
        width: 800,
        height: 600,
      },
    })

    expect(post.value.image?.src).toBe(
      'https://cms.example/sites/default/files/poster.jpg',
    )
  })

  it('prefers explicit node editLink over source editLink', () => {
    const { post } = useTeaserPost(
      {
        props: {
          editLink: 'https://cms.local/stir_layout_builder/node/1/paragraphs/999/edit',
        },
      },
      {
        editLink: 'https://cms.local/node/15/edit',
      },
    )

    expect(post.value.editLink).toBe('https://cms.local/node/15/edit')
  })

  it('falls back to source editLink when node editLink is not provided', () => {
    const { post } = useTeaserPost(
      {
        editLink: 'https://cms.local/node/15/edit',
      },
      {
        url: '/node/15',
      },
    )

    expect(post.value.editLink).toBe(
      'https://cms.local/node/15/edit',
    )
  })

  it('returns undefined when no explicit edit link exists', () => {
    const { post } = useTeaserPost(
      {},
      {
        title: 'No Link Teaser',
      },
    )

    expect(post.value.editLink).toBeUndefined()
  })

  it('uses props.editLink when it is a node edit link', () => {
    const { post } = useTeaserPost(
      {
        props: {
          editLink: 'https://cms.local/node/15/edit',
        },
      },
      {
        title: 'Nested node link',
      },
    )

    expect(post.value.editLink).toBe('https://cms.local/node/15/edit')
  })

  it('ignores non-node props.editLink on child payloads', () => {
    const { post } = useTeaserPost(
      {
        props: {
          editLink: 'https://cms.local/stir_layout_builder/node/1/paragraphs/999/edit',
        },
      },
      {
        title: 'Nested paragraph link only',
      },
    )

    expect(post.value.editLink).toBeUndefined()
  })

  it('ignores non-node edit links with node edit paths in query strings', () => {
    const { post } = useTeaserPost(
      {
        props: {
          editLink: 'https://cms.local/stir_layout_builder/node/1/paragraphs/999/edit?destination=/node/15/edit',
        },
      },
      {
        title: 'Nested paragraph destination',
      },
    )

    expect(post.value.editLink).toBeUndefined()
  })

  it('returns the hero media edit target so the card can offer Change image', () => {
    const target = {
      entityType: 'paragraph',
      entityId: '218',
      fieldName: 'field_media',
      cardinality: -1,
      bundles: [{ id: 'image', label: 'Image', kind: 'image', upload: true, extensions: 'jpg png', maxBytes: 0, altRequired: true }],
    }
    const { post } = useTeaserPost(
      { props: {}, media: { src: '/poster.jpg' }, mediaEdit: target },
      { editLink: 'https://cms.local/node/15/edit' },
    )

    expect(post.value.editLink).toBe('https://cms.local/node/15/edit')
    expect(post.value.mediaEdit).toMatchObject({ entityType: 'paragraph', entityId: '218', fieldName: 'field_media' })
  })

  it('reads a mediaMediaEdit prop and drops a malformed target', () => {
    expect(useTeaserPost({ props: { mediaMediaEdit: { entityType: 'paragraph' } } }).post.value.mediaEdit).toBeNull()
    expect(useTeaserPost({}).post.value.mediaEdit).toBeNull()
  })
})
