import { describe, expect, it } from 'vitest'
import {
  headerClassName,
  headerConfigString,
  headerDesktopBreakpoint,
  headerDesktopClasses,
  headerDesktopLayout,
  headerLogoSurface,
  headerMenuAngleStyle,
  headerNavUi,
  headerToggleDirection,
  headerTransparentSurface,
  heroUnderHeaderIsDark,
  joinHeaderClasses,
} from '../../layers/theme/app/utils/headerTheme'

describe('header theme', () => {
  it('switches to the desktop menu at lg unless a site asks for xl', () => {
    expect(headerDesktopBreakpoint(undefined)).toBe('lg')
    expect(headerDesktopBreakpoint('md')).toBe('lg')
    expect(headerDesktopBreakpoint('xl')).toBe('xl')
    expect(headerDesktopClasses('lg').showFlex).toBe('hidden lg:flex')
    expect(headerDesktopClasses('xl')).toEqual({
      flexOne: 'xl:flex-1',
      showFlex: 'hidden xl:flex',
      showInlineFlex: 'hidden xl:inline-flex',
      hideFromDesktop: 'xl:hidden',
      collapseFromDesktop: 'block xl:hidden xl:flex-0',
    })
  })

  it('falls back to the documented defaults for unknown values', () => {
    expect(headerToggleDirection('left')).toBe('left')
    expect(headerToggleDirection('diagonal')).toBe('right')
    expect(headerDesktopLayout('split-logo')).toBe('split-logo')
    expect(headerDesktopLayout('toggle')).toBe('toggle')
    expect(headerDesktopLayout(undefined)).toBe('default')
    expect(headerLogoSurface('dark')).toBe('dark')
    expect(headerLogoSurface(1)).toBe('auto')
    expect(headerTransparentSurface('dark', true)).toBe('dark')
    expect(headerTransparentSurface('dark', false)).toBe('auto')
  })

  it('keeps menu links white and the dropdown on the page surface over a dark hero', () => {
    const ui = { link: 'uppercase', item: 'px-2' }

    const focus = 'focus-visible:before:outline-current'

    // Focus outlines follow the link's text colour on every header surface.
    expect(headerNavUi(ui, 'auto', false)).toEqual({
      link: `${focus} uppercase`,
      childLink: focus,
      item: 'px-2',
    })
    expect(headerNavUi(ui, 'dark', false)).toEqual({
      link: `${focus} text-highlighted uppercase`,
      childLink: focus,
      item: 'px-2',
      viewport: 'light',
    })
    expect(headerNavUi(undefined, 'dark', true)).toEqual({
      link: `${focus} text-highlighted`,
      childLink: focus,
      viewport: '',
    })
  })

  it('treats a hero as dark under the header only when it renders dark', () => {
    const fallback = 'dark text-default bg-black'

    expect(heroUnderHeaderIsDark(null, fallback)).toBe(false)
    expect(heroUnderHeaderIsDark({ image: { src: '/a.jpg' } }, '')).toBe(true)
    expect(heroUnderHeaderIsDark({ description: 'Intro' }, fallback)).toBe(true)
    expect(heroUnderHeaderIsDark({ description: 'Intro' }, 'bg-white')).toBe(false)
    expect(heroUnderHeaderIsDark({ description: '' }, fallback)).toBe(false)
    expect(headerConfigString('  primary ')).toBe('primary')
    expect(headerConfigString('  ')).toBeUndefined()
    expect(headerConfigString(3)).toBeUndefined()
  })

  it('flattens class config and drops empty fragments', () => {
    expect(headerClassName([' a ', ['b', ''], 1])).toBe('a b')
    expect(headerClassName({ a: true })).toBe('')
    expect(joinHeaderClasses('x', false, undefined, ['y', 'z'], '')).toBe('x y z')
  })

  it('builds angled slideover variables only when the panel is angled', () => {
    expect(headerMenuAngleStyle(undefined)).toBeUndefined()
    expect(headerMenuAngleStyle({ angle: false, angleDeg: 50 })).toBeUndefined()
    expect(headerMenuAngleStyle({ angle: true })).toEqual({ '--stir-menu-angle-edge': '22.75%' })
    expect(headerMenuAngleStyle({ angle: true, angleDeg: 200, angleOffsetX: 12 })).toEqual({
      '--stir-menu-angle-edge': '48%',
      '--stir-menu-offset-x': '12px',
    })
    expect(headerMenuAngleStyle({ angle: true, angleDeg: Number.NaN, angleOffsetX: '2rem' })).toEqual({
      '--stir-menu-angle-edge': '22.75%',
      '--stir-menu-offset-x': '2rem',
    })
  })
})
