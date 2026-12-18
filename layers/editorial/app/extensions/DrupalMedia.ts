import { createPreservedElement } from './preservedElement'

export const DrupalMedia = createPreservedElement({
  name: 'drupalMedia',
  tag: 'drupal-media',
  label: (attributes) => {
    const mediaType = attributes['data-media-type']?.trim()

    return mediaType ? `Embedded ${mediaType.replaceAll('_', ' ')}` : 'Embedded media'
  },
})
