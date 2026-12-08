/**
 * @module \@polar/polar/plugins/zoom/store
 */

import type { ZoomPluginOptions } from './types'

import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed } from 'vue'

import { useSpaceDetector } from '@/composables/spaceDetector'
import { useCoreStore } from '@/core/stores'

import { PluginId } from './types'

/**
 * @function
 *
 * Plugin store for zoom buttons and zoom slider.
 */

export const useZoomStore = defineStore('plugins/zoom', () => {
	const coreStore = useCoreStore()

	const configuration = computed(
		() => coreStore.configuration[PluginId] as ZoomPluginOptions
	)

	const zoomLevel = computed({
		get: () => coreStore.zoom,
		set: (value) => {
			coreStore.zoom = value
		},
	})

	const layoutTag = computed(() => configuration.value.layoutTag ?? '')

	const zoomLevels = computed(() =>
		coreStore.configuration.options.map((option) => option.zoomLevel)
	)
	const minimumZoomLevel = computed(() => Math.min(...zoomLevels.value))
	const maximumZoomLevel = computed(() => Math.max(...zoomLevels.value))
	const minimumZoomLevelActive = computed(
		() => zoomLevel.value <= minimumZoomLevel.value
	)
	const maximumZoomLevelActive = computed(
		() => zoomLevel.value >= maximumZoomLevel.value
	)

	const renderType = computed(
		() => configuration.value.renderType ?? 'independent'
	)

	const renderHorizontal = computed(
		() =>
			(renderType.value === 'iconMenu' && coreStore.deviceIsHorizontal) ||
			(renderType.value === 'independent' &&
				['TOP_MIDDLE', 'BOTTOM_MIDDLE'].includes(layoutTag.value))
	)

	const { spaceDirection: tooltipPosition } = useSpaceDetector(configuration)

	const zoomUiVisible = computed(
		() => configuration.value.showMobile || !coreStore.hasSmallDisplay
	)
	const zoomSliderVisible = computed(() => configuration.value.showZoomSlider)

	const zoomInIcon = computed(
		() => configuration.value.icons?.zoomIn ?? 'kern-icon--add'
	)
	const zoomOutIcon = computed(
		() => configuration.value.icons?.zoomOut ?? 'kern-icon--remove'
	)

	return {
		/**
		 * Current zoom level.
		 */
		zoomLevel,

		/**
		 * Minimum zoom level.
		 *
		 * @readonly
		 */
		minimumZoomLevel,

		/**
		 * Whether minimum zoom level is active.
		 *
		 * @readonly
		 */
		minimumZoomLevelActive,

		/**
		 * Maximum zoom level.
		 *
		 * @readonly
		 */
		maximumZoomLevel,

		/**
		 * Whether maximum zoom level is active.
		 *
		 * @readonly
		 */
		maximumZoomLevelActive,

		/**
		 * Whether zoom buttons and slider should be rendered.
		 *
		 * @alpha
		 * @readonly
		 */
		zoomUiVisible,

		/**
		 * Whether zoom slider should be rendered.
		 *
		 * @alpha
		 * @readonly
		 */
		zoomSliderVisible,

		/**
		 * CSS icon class for the icon of the zoom in button.
		 *
		 * @alpha
		 * @readonly
		 */
		zoomInIcon,

		/**
		 * CSS icon class for the icon of the zoom out button.
		 *
		 * @alpha
		 * @readonly
		 */
		zoomOutIcon,

		/**
		 * Whether the zoom UI should be rendered horizontally.
		 *
		 * @alpha
		 * @readonly
		 */
		renderHorizontal,

		/**
		 * Indicates in which direction of the element space is available for a tooltip.
		 *
		 * @alpha
		 * @readonly
		 */
		tooltipPosition,
	}
})

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useZoomStore, import.meta.hot))
}

if (import.meta.vitest) {
	const { expect, test: _test, vi } = import.meta.vitest
	const { createPinia, setActivePinia } = await import('pinia')
	const { reactive } = await import('vue')
	const useCoreStoreFile = await import('@/core/stores')

	/* eslint-disable no-empty-pattern */
	const test = _test.extend<{
		coreStore: {
			zoom: number
			hasSmallDisplay: boolean
			deviceIsHorizontal: boolean
			configuration: Record<string, unknown>
		}
		store: ReturnType<typeof useZoomStore>
	}>({
		coreStore: [
			async ({}, use) => {
				const coreStore = reactive({
					zoom: 5,
					hasSmallDisplay: false,
					deviceIsHorizontal: false,
					configuration: {
						[PluginId]: {},
						options: [{ zoomLevel: 2 }, { zoomLevel: 9 }, { zoomLevel: 4 }],
					},
				})
				// @ts-expect-error | Mocking useCoreStore
				vi.spyOn(useCoreStoreFile, 'useCoreStore').mockReturnValue(coreStore)
				await use(coreStore)
			},
			{ auto: true },
		],
		store: async ({}, use) => {
			setActivePinia(createPinia())
			await use(useZoomStore())
		},
	})
	/* eslint-enable no-empty-pattern */

	test('Zoom level bounds are derived from the configured options', ({
		store,
	}) => {
		expect(store.minimumZoomLevel).toBe(2)
		expect(store.maximumZoomLevel).toBe(9)
	})

	test.for([
		{ zoom: 2, min: true, max: false },
		{ zoom: 5, min: false, max: false },
		{ zoom: 9, min: false, max: true },
	])(
		'Zoom limits are flagged at the bounds (zoom=$zoom)',
		({ zoom, min, max }, { store, coreStore }) => {
			coreStore.zoom = zoom
			expect(store.minimumZoomLevelActive).toBe(min)
			expect(store.maximumZoomLevelActive).toBe(max)
		}
	)

	test('Setting the zoom level writes through to the core store', ({
		store,
		coreStore,
	}) => {
		store.zoomLevel = 7
		expect(coreStore.zoom).toBe(7)
	})

	test('Icons fall back to defaults and respect overrides', ({
		store,
		coreStore,
	}) => {
		expect(store.zoomInIcon).toBe('kern-icon--add')
		expect(store.zoomOutIcon).toBe('kern-icon--remove')

		coreStore.configuration[PluginId] = {
			icons: { zoomIn: 'custom-in', zoomOut: 'custom-out' },
		}
		expect(store.zoomInIcon).toBe('custom-in')
		expect(store.zoomOutIcon).toBe('custom-out')
	})

	test.for([
		{ small: true, showMobile: false, visible: false },
		{ small: true, showMobile: true, visible: true },
		{ small: false, showMobile: false, visible: true },
	])(
		'UI visibility depends on display size and showMobile (small=$small, showMobile=$showMobile)',
		({ small, showMobile, visible }, { store, coreStore }) => {
			coreStore.hasSmallDisplay = small
			coreStore.configuration[PluginId] = { showMobile }
			expect(store.zoomUiVisible).toBe(visible)
		}
	)

	test.for([
		{ renderType: undefined, layoutTag: 'TOP_MIDDLE', horizontal: true },
		{ renderType: 'independent', layoutTag: 'BOTTOM_MIDDLE', horizontal: true },
		{ renderType: 'independent', layoutTag: 'TOP_LEFT', horizontal: false },
		{ renderType: 'iconMenu', layoutTag: 'TOP_MIDDLE', horizontal: false },
	])(
		'Horizontal rendering depends on render type and layout (renderType=$renderType, layoutTag=$layoutTag)',
		({ renderType, layoutTag, horizontal }, { store, coreStore }) => {
			coreStore.configuration[PluginId] = { renderType, layoutTag }
			expect(store.renderHorizontal).toBe(horizontal)
		}
	)

	test('Icon menu rendering follows the device orientation', ({
		store,
		coreStore,
	}) => {
		coreStore.configuration[PluginId] = { renderType: 'iconMenu' }
		coreStore.deviceIsHorizontal = true
		expect(store.renderHorizontal).toBe(true)
	})
}
