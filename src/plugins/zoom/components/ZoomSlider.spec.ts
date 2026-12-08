import { createTestingPinia } from '@pinia/testing'
import { mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'

import { mockedT } from '@/test/utils/mockI18n'

import { useZoomStore } from '../store'
import { PluginId } from '../types'
import ZoomSlider from './ZoomSlider.vue'

function mountSlider(pluginOptions: Record<string, unknown> = {}) {
	return mount(ZoomSlider, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
					initialState: {
						main: {
							zoom: 5,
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

test('Slider range is derived from the zoom levels and reflects the current zoom', () => {
	const input = mountSlider().find('input[type="range"]')

	expect(input.attributes('min')).toBe('2')
	expect(input.attributes('max')).toBe('9')
	expect((input.element as HTMLInputElement).value).toBe('5')
})

test('Moving the slider changes the zoom level', async () => {
	const wrapper = mountSlider()
	const store = useZoomStore()

	await wrapper.find('input').setValue(7)

	expect(store.zoomLevel).toBe(7)
})

test.for([
	{ layoutTag: 'TOP_MIDDLE', vertical: false },
	{ layoutTag: 'TOP_LEFT', vertical: true },
])(
	'Slider is vertical unless rendered horizontally (layoutTag=$layoutTag)',
	({ layoutTag, vertical }) => {
		const input = mountSlider({ layoutTag }).find('input')

		expect(input.classes('polar-plugin-zoom-slider-vertical')).toBe(vertical)
	}
)
