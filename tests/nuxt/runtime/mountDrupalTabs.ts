import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import DrupalTabs from '../../../layers/editorial/app/components/Drupal/Tabs.vue'

// The app shell's UApp provides tooltips, which the bar uses outside production.
const DrupalTabsInApp = defineComponent({
  render: () => h(UApp, null, () => h(DrupalTabs)),
})

export const mountDrupalTabs = (
  options?: Parameters<typeof mountSuspended>[1],
) => mountSuspended(DrupalTabsInApp, options)
