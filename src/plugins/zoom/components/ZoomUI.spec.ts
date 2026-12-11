import { createTestingPinia } from '@pinia/testing'
import { mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'

import { mockedT } from '@/test/utils/mockI18n'

import { PluginId } from '../types'
import ZoomUI from './ZoomUI.vue'

function mountUi(
	pluginOptions: Record<string, unknown> = {},
	coreState: Record<string, unknown> = {}
) {
	return mount(ZoomUI, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
					initialState: {
						main: {
							zoom: 5,
							...coreState,
							configuration: {
								[PluginId]: pluginOptions,
								options: [{ zoomLevel: 2 }, { zoomLevel: 9 }],
							},
						},
					},
				}),
			],
			mocks: { $t: mockedT },
		},
	})
}

test('Renders zoom buttons, but no slider by default', () => {
	const wrapper = mountUi()

	expect(wrapper.findAll('button')).toHaveLength(2)
	expect(wrapper.find('input[type="range"]').exists()).toBe(false)
})

test('Renders the slider if enabled', () => {
	const wrapper = mountUi({ showZoomSlider: true })

	expect(wrapper.find('input[type="range"]').exists()).toBe(true)
})

test('Renders nothing on small displays unless showMobile is set', () => {
	const hidden = mountUi({}, { hasSmallDisplay: true })
	const shown = mountUi({ showMobile: true }, { hasSmallDisplay: true })

	expect(hidden.find('.polar-plugin-zoom-ui').exists()).toBe(false)
	expect(shown.find('.polar-plugin-zoom-ui').exists()).toBe(true)
})

test('Uses horizontal layout in top and bottom middle positions', () => {
	const horizontal = mountUi({ layoutTag: 'TOP_MIDDLE' })
	const vertical = mountUi({ layoutTag: 'TOP_LEFT' })

	expect(horizontal.classes('polar-plugin-zoom-ui-horizontal')).toBe(true)
	expect(vertical.classes('polar-plugin-zoom-ui-horizontal')).toBe(false)
})
