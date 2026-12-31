import { mountSuspended } from '@nuxt/test-utils/runtime'
import { computed, defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'
import { layoutEditLinksKey, presentationEditTargetsKey } from '../../../layers/theme/app/utils/layoutEditLinks'

const editControlsStub = defineComponent({
  props: { actions: { type: Array, default: () => [] } },
  setup: props => () => h('div', {
    'data-admin-ui-controls': '',
    'data-action-keys': props.actions.map(action => (action as { key: string }).key).join(','),
  }),
})

const hero = 'https://cms.example/paragraph/7/edit'
const layout = 'https://cms.example/paragraph/9/edit'

// An outer tab with `outer` props around an inner tab with `inner` props; the
// inner tab's action keys.
async function innerKeys(outer: Record<string, unknown> | null, inner: Record<string, unknown>) {
  const innerTab = () => h('div', { id: 'inner' }, [h(EditLink, inner)])
  const wrapper = await mountSuspended(defineComponent({
    render: () => outer ? h(EditLink, outer, { default: innerTab }) : innerTab(),
  }), {
    global: {
      provide: {
        [layoutEditLinksKey as symbol]: computed(() => new Map([['layout-parent', { editLink: layout }]])),
        [presentationEditTargetsKey as symbol]: computed(() => new Map([[hero, { paragraphId: 7 }], [layout, { paragraphId: 9 }]])),
      },
      stubs: { EditControls: editControlsStub, LazyEditControls: editControlsStub },
    },
  })

  return wrapper.get('#inner [data-admin-ui-controls]').attributes('data-action-keys')
}

describe('nested edit tabs', () => {
  it('a hero\'s field repeats neither the hero\'s pen nor its settings', async () => {
    expect(await innerKeys({ id: 7, link: hero }, { id: 7, link: hero, showQuickEdit: true })).toBe('quick')
  })

  it('a Text block\'s field, its only tab, keeps Full edit and settings', async () => {
    expect(await innerKeys(null, { id: 7, link: hero, showQuickEdit: true })).toBe('quick,full,presentation')
  })

  it('a button in a layout keeps its own tab, but not the layout\'s settings the layout offers', async () => {
    expect(await innerKeys({ id: 9, link: layout }, { id: 42, link: 'https://cms.example/paragraph/42/edit', parentUuid: 'layout-parent' })).toBe('full')
  })

  it('an accordion item, or a carousel item without images, keeps its own Full edit', async () => {
    expect(await innerKeys({ id: 3, link: 'https://cms.example/paragraph/3/edit' }, { id: 4, link: 'https://cms.example/paragraph/4/edit' })).toBe('full')
  })
})
