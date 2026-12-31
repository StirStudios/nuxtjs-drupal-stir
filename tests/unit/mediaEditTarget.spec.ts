import { describe, expect, it } from 'vitest'
import {
  entityMediaApiPath,
  mediaAcceptList,
  mediaEditBelongsTo,
  mediaFieldAction,
  mediaFieldDescription,
  mediaFieldLimit,
  mediaFieldNoun,
  mediaFileProblem,
  normalizeMediaEditTarget,
} from '../../layers/theme/app/utils/mediaEditTarget'
import { createUpstreamMediaEditError, parseMediaBundle, parseMediaOrientation } from '../../layers/editorial/server/utils/mediaEditApi'
import { readContractJson } from '../contracts/contractFiles'

const image = { id: 'image', label: 'Image', kind: 'image' as const, upload: true, extensions: 'jpg png', maxBytes: 1024 * 1024, altRequired: true }
const video = { id: 'remote_video', label: 'Remote video', kind: 'video' as const, upload: false, extensions: '', maxBytes: 0, altRequired: false }
const target = { entityType: 'paragraph', entityId: '12', fieldName: 'field_media', cardinality: -1, bundles: [image] }

describe('media edit targets', () => {
  it('reads a valid target and builds its save path', () => {
    const normalized = normalizeMediaEditTarget(target)

    expect(normalized).toEqual(target)
    expect(entityMediaApiPath(normalized!)).toBe('/api/entity-media/paragraph/12/field_media')
    expect(mediaFieldLimit(normalized!)).toBe(Number.POSITIVE_INFINITY)
    expect(mediaFieldLimit({ ...normalized!, cardinality: 1 })).toBe(1)
  })

  it('takes no more than the page shows when Drupal sends a display limit', () => {
    const banner = normalizeMediaEditTarget({ ...target, limit: 1 })

    expect(banner?.limit).toBe(1)
    expect(mediaFieldLimit(banner!)).toBe(1)
    expect(mediaFieldLimit(normalizeMediaEditTarget({ ...target, cardinality: 2, limit: 5 })!)).toBe(2)
    expect(normalizeMediaEditTarget({ ...target, limit: 0 })).not.toHaveProperty('limit')
    expect(mediaFieldDescription(1)).toMatch('Shows one image')
    expect(mediaFieldDescription(3)).toMatch('up to 3 images')
    expect(mediaFieldDescription(Number.POSITIVE_INFINITY, 2)).toMatch('Needs at least 2 images')
    expect(mediaFieldDescription(4, 2)).toMatch('up to 4 images. Needs at least 2.')
    expect(mediaFieldDescription(3, 3)).toMatch('Needs exactly 3 images')
    expect(normalizeMediaEditTarget({ ...target, minimum: 2 })?.minimum).toBe(2)
    expect(normalizeMediaEditTarget({ ...target, minimum: 0 })).not.toHaveProperty('minimum')
  })

  it('reads a video type, which is chosen from the library and never uploaded', () => {
    const videos = normalizeMediaEditTarget({ ...target, cardinality: 1, bundles: [{ ...video, upload: true }] })

    expect(videos?.bundles).toEqual([video])
    expect(mediaFieldNoun(videos!)).toEqual({ one: 'video', many: 'videos' })
    expect(mediaFieldNoun(target)).toEqual({ one: 'image', many: 'images' })
    expect(mediaFieldNoun({ ...target, bundles: [image, video] })).toEqual({ one: 'media item', many: 'media items' })
    expect(mediaFieldDescription(1, 0, mediaFieldNoun(videos!), false)).toBe('Shows one video. Choose it from the library.')
    expect(mediaFieldDescription(3, 0, mediaFieldNoun(videos!), false)).toBe('Shows up to 3 videos. Choose them from the library.')
    expect(mediaFieldAction(videos!)).toEqual({ title: 'Change video', ariaLabel: 'Change this video' })
    expect(mediaFieldAction(target)).toEqual({ title: 'Change images', ariaLabel: 'Change the images in this block' })
    expect(mediaFieldAction({ ...target, cardinality: 1, bundles: [image, video] })).toEqual({ title: 'Change media', ariaLabel: 'Change this media' })
    // Stir Tools before contract 1.62.0 sent images without a kind.
    const { kind: _kind, upload: _upload, ...older } = image

    expect(normalizeMediaEditTarget({ ...target, bundles: [older] })?.bundles).toEqual([image])
  })

  it('refuses malformed targets, so no control shows', () => {
    expect(normalizeMediaEditTarget(null)).toBeNull()
    expect(normalizeMediaEditTarget({ ...target, entityId: '1/../2' })).toBeNull()
    expect(normalizeMediaEditTarget({ ...target, cardinality: 0 })).toBeNull()
    expect(normalizeMediaEditTarget({ ...target, bundles: [{ id: 'Bad Id' }] })).toBeNull()
  })

  it('checks a file against the media type before sending it', () => {
    expect(mediaAcceptList(image)).toBe('.jpg,.png')
    expect(mediaFileProblem({ name: 'a.JPG', size: 10 }, image)).toBe('')
    expect(mediaFileProblem({ name: 'a.svg', size: 10 }, image)).toMatch('not an allowed file type')
    expect(mediaFileProblem({ name: 'a.png', size: 2 * 1024 * 1024 }, image)).toMatch('larger than 1 MB')
  })
})

describe('media edit upstream errors', () => {
  it('passes on any media type name and leaves the type to Drupal', () => {
    expect(parseMediaBundle('image')).toBe('image')
    expect(parseMediaBundle('bunny_video')).toBe('bunny_video')
    expect(() => parseMediaBundle('../image')).toThrow('Unsupported media type.')
    expect(() => parseMediaBundle(undefined)).toThrow('Unsupported media type.')
  })

  const item = { mid: 3, bundle: 'image', name: 'Beach', thumb: '/t.jpg', alt: 'A beach' }

  it('keeps a duplicate upload\'s existing item', () => {
    const error = createUpstreamMediaEditError(
      { statusCode: 409, data: { ok: false, duplicate: true, message: 'Already in the library.', item } },
      'Unable to upload the file.',
    )

    expect(error.statusCode).toBe(409)
    expect(error.statusMessage).toBe('Already in the library.')
    expect(error.data).toEqual({ duplicate: true, item })
  })

  it('passes Drupal\'s wording for client errors and hides server errors', () => {
    expect(createUpstreamMediaEditError({ statusCode: 422, data: { message: 'Add alt text.' } }, 'Fallback').statusMessage)
      .toBe('Add alt text.')
    const server = createUpstreamMediaEditError({ statusCode: 500, data: { message: 'Stack trace' } }, 'Fallback')

    expect(server.statusCode).toBe(502)
    expect(server.statusMessage).toBe('Fallback')
  })
})

describe('Stir Tools media contract fixtures', () => {
  it('reads Drupal\'s target as sent', () => {
    const target = readContractJson('fixtures/editable-media-target.json')

    expect(normalizeMediaEditTarget(target)).toEqual(target)
  })

  it('reads Drupal\'s video target as sent', () => {
    const target = readContractJson('fixtures/editable-media-target-video.json')

    expect(normalizeMediaEditTarget(target)).toEqual(target)
  })

  it('sends only the image orientations the library labels and filters by', () => {
    const library = readContractJson('fixtures/editable-media-library.json') as { items: { orientation?: string }[] }
    const orientations = library.items.map(item => item.orientation).filter(Boolean)

    expect(orientations.length).toBeGreaterThan(0)
    expect(orientations.every(value => parseMediaOrientation(value) === value)).toBe(true)
  })

  it('keeps Drupal\'s duplicate answer for the panel', () => {
    const duplicate = readContractJson('fixtures/editable-media-duplicate.json') as { message: string, item: unknown }
    const error = createUpstreamMediaEditError({ statusCode: 409, data: duplicate }, 'Fallback')

    expect(error.statusMessage).toBe(duplicate.message)
    expect(error.data).toEqual({ duplicate: true, item: duplicate.item })
  })
})

describe('mediaEditBelongsTo', () => {
  const target = { entityType: 'paragraph', entityId: '42', fieldName: 'field_media', cardinality: 1, bundles: [] }

  it('matches the tab\'s paragraph id first', () => {
    expect(mediaEditBelongsTo(target, 42)).toBe(true)
    expect(mediaEditBelongsTo(target, 43, '/paragraph/42/edit')).toBe(false)
  })

  it('matches the entity in an edit link, singular or plural', () => {
    expect(mediaEditBelongsTo(target, undefined, '/stir_layout_builder/node/2015/paragraphs/42/edit')).toBe(true)
    expect(mediaEditBelongsTo(target, undefined, '/paragraph/42/edit?destination=/about')).toBe(true)
    expect(mediaEditBelongsTo(target, undefined, '/stir_layout_builder/node/2015/paragraphs/420/edit')).toBe(false)
    expect(mediaEditBelongsTo({ ...target, entityType: 'node', entityId: '2015' }, undefined, '/stir_layout_builder/node/2015/paragraphs/42/edit')).toBe(false)
  })
})

