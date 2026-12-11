import { createTestingPinia } from '@pinia/testing'
import { mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'

import { mockedT } from '@/test/utils/mockI18n'

import { useZoomStore } from '../store'
import { PluginId } from '../types'
import ZoomButtons from './ZoomButtons.vue'

test('Zoom buttons change the zoom level', async () => {
	const wrapper = mount(ZoomButtons, {
		global: {
			plugins: [
				createTestingPinia({
					createSpy: vi.fn,
					initialState: {
						main: {
							zoom: 5,
							configuration: {
								[PluginId]: {},
								options: [{ zoomLevel: 0 }, { zoomLevel: 10 }],
							},
						},
					},
				}),
			],
			mocks: { $t: mockedT },
		},
	})
	const store = useZoomStore()

	const [zoomIn, zoomOut] = wrapper.findAll('button')
	if (!zoomIn || !zoomOut) {
		throw new Error('Expected zoom-in and zoom-out buttons')
	}

	await zoomIn.trigger('click')
	expect(store.zoomLevel).toBe(6)

	await zoomOut.trigger('click')
	await zoomOut.trigger('click')
	expect(store.zoomLevel).toBe(4)
})
