import type { Feature, MapBrowserEvent } from 'ol'
import type { EventsKey } from 'ol/events'
import type { FeatureLike } from 'ol/Feature'
import type BaseLayer from 'ol/layer/Base'
import type VectorLayer from 'ol/layer/Vector'
import type { Style } from 'ol/style'
import type {
	MarkerLayer,
	MarkerLayerConfiguration,
	MarkerStyle,
	PluginId,
} from '../types'

import { unByKey } from 'ol/Observable'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, shallowRef, watch } from 'vue'

import { isVisible } from '@/lib/invisibleStyle'
import { mergeConfiguration } from '@/lib/mergeConfiguration'

import { useClusterMarker } from '../composables/useClusterMarker'
import { resolveClusterClick } from '../utils/map/resolveClusterClick'
import { MarkerStyleFactory } from '../utils/markers'
import { useMainStore } from './main'
import { usePluginStore } from './plugin'

/**  these have been measured to fit once and influence marker size
 *  [40, 36] is the smallest size that worked well, so we kept it and scaled it up
 */
const imgSize: [number, number] = [40 * 2, 36 * 2]
const imgSizeMulti: [number, number] = [40 * 2, 36 * 2]

const defaultStroke = '#FFFFFF'
const defaultStrokeWidth = '2'

const defaultStyle: MarkerStyle = {
	clusterSize: imgSizeMulti,
	fill: '#005CA9',
	size: imgSize,
	stroke: defaultStroke,
	strokeWidth: defaultStrokeWidth,
}
const hoverStyle: MarkerStyle = {
	clusterSize: imgSizeMulti,
	fill: '#7B1045',
	size: imgSize,
	stroke: defaultStroke,
	strokeWidth: defaultStrokeWidth,
}
const selectionStyle: MarkerStyle = {
	clusterSize: imgSizeMulti,
	fill: '#679100',
	size: imgSize,
	stroke: defaultStroke,
	strokeWidth: defaultStrokeWidth,
}
const unselectableStyle: MarkerStyle = {
	clusterSize: imgSizeMulti,
	fill: '#333333',
	size: imgSize,
	stroke: defaultStroke,
	strokeWidth: defaultStrokeWidth,
}

const layerDefaults = {
	defaultStyle,
	hoverStyle,
	selectionStyle,
	unselectableStyle,
	isSelectable: () => true,
} satisfies Partial<MarkerLayerConfiguration>

export const useMarkerStore = defineStore('marker', () => {
	const mainStore = useMainStore()
	const configuration = computed(() => mainStore.configuration.markers)
	let markerStyleFactory: MarkerStyleFactory

	const layers = Object.fromEntries(
		configuration.value?.layers
			.map((layer) => mergeConfiguration(layerDefaults, layer))
			.map((layer) => [layer.id, layer as MarkerLayer]) ?? []
	)

	function renderSouthernmostOnTop(a: FeatureLike, b: FeatureLike) {
		return (
			(b.getGeometry()?.getExtent()[1] ?? 0) -
			(a.getGeometry()?.getExtent()[1] ?? 0)
		)
	}

	function getLayerConfiguration(id: string) {
		return layers[id] as MarkerLayer
	}

	function layerFilter(layer: BaseLayer) {
		return Object.hasOwn(layers, layer.get('id'))
	}

	function getStyle(
		feature: Feature,
		layerId: string,
		hovered: boolean,
		selected: boolean
	): Style {
		const layerConfiguration = getLayerConfiguration(layerId)
		const clusterFeatures = feature.get('features') || [feature]
		return markerStyleFactory.buildMarkerStyle(
			clusterFeatures.some(layerConfiguration.isSelectable)
				? selected
					? layerConfiguration.selectionStyle
					: hovered
						? layerConfiguration.hoverStyle
						: layerConfiguration.defaultStyle
				: layerConfiguration.unselectableStyle,
			clusterFeatures.length,
			displayFeatureCount.value
		)
	}

	const selectedFeature = shallowRef<Feature | null>(null)
	const {
		cluster: selectedCluster,
		clusterFeatures: selectedClusterFeatures,
		clusterCoordinates: selectedCoordinates,
	} = useClusterMarker(selectedFeature, (active, cluster) =>
		getStyle(
			cluster,
			cluster.get('_polarLayerId'),
			cluster === hoveredCluster.value,
			active
		)
	)
	watch(selectedFeature, (newFeature) => {
		if (newFeature && selectedCluster.value) {
			mainStore.centerOnFeature(selectedCluster.value)
		}
	})

	const hoveredFeature = shallowRef<Feature | null>(null)
	const {
		cluster: hoveredCluster,
		clusterFeatures: hoveredClusterFeatures,
		clusterCoordinates: hoveredCoordinates,
	} = useClusterMarker(hoveredFeature, (active, cluster) =>
		getStyle(
			cluster,
			cluster.get('_polarLayerId'),
			active,
			cluster === selectedCluster.value
		)
	)

	function mapPointerMove({ map, pixel }: MapBrowserEvent) {
		const feature = map.getFeaturesAtPixel(pixel, {
			layerFilter,
		})[0] as Feature | null

		if (!feature) {
			hoveredFeature.value = null
			return
		}

		const layerConfiguration = getLayerConfiguration(
			feature.get('_polarLayerId') as string
		)

		const clusterFeatures = feature.get('features') || [feature]
		const selectableClusterFeatures = clusterFeatures.filter(
			layerConfiguration.isSelectable
		)
		if (selectableClusterFeatures.length === 0) {
			return
		}

		hoveredFeature.value = selectableClusterFeatures[0]
	}

	const clusterClickZoom = computed(
		() => (configuration.value?.clusterClickZoom as boolean) || false
	)

	const displayFeatureCount = computed(
		() => configuration.value?.displayFeatureCount || false
	)

	const isMaxZoom = computed(
		() => mainStore.map.getView().getMaxZoom() === mainStore.zoom
	)

	const callOnMapSelect = computed(() =>
		typeof configuration.value?.callOnMapSelect === 'undefined'
			? {
					action: 'openMenuById',
					payload: 'gfi',
					pluginName: 'iconMenu',
				}
			: configuration.value.callOnMapSelect
	)

	let lastClickEvent: PointerEvent | KeyboardEvent | WheelEvent | null = null

	function mapClick(event: MapBrowserEvent) {
		const { map, pixel } = event
		const feature = map.getFeaturesAtPixel(pixel, {
			layerFilter,
		})[0] as Feature | null

		if (!feature) {
			selectedFeature.value = null
			return
		}

		const layerConfiguration = getLayerConfiguration(
			feature.get('_polarLayerId') as string
		)

		const clusterFeatures = feature.get('features') || [feature]
		const selectableClusterFeatures = clusterFeatures.filter(
			layerConfiguration.isSelectable
		)
		if (selectableClusterFeatures.length === 0) {
			return
		}

		event.stopPropagation()
		lastClickEvent = event.originalEvent

		if (
			clusterClickZoom.value &&
			clusterFeatures.length > 1 &&
			!isMaxZoom.value
		) {
			resolveClusterClick(map, feature)
			return
		}

		selectedFeature.value = selectableClusterFeatures[0]

		if (callOnMapSelect.value) {
			const mainStore = useMainStore()
			const { action, payload, pluginName } = callOnMapSelect.value
			if (!pluginName) {
				mainStore[action](payload)
				return
			}

			const pluginListStore = usePluginStore()
			const pluginStore = pluginListStore.getPluginStore(pluginName as PluginId)
			if (!pluginStore) {
				// As the default assumes IconMenu is available, we don't want to throw an error if the plugin is not installed.
				return
			}
			pluginStore[action](payload)
		}
	}

	function mapSingleClick(event: MapBrowserEvent) {
		if (event.originalEvent === lastClickEvent) {
			event.stopPropagation()
		}
	}

	const listenerKeys: EventsKey[] = []
	const teardownCallbacks: (() => void)[] = []

	function setup() {
		mainStore.map
			.getLayers()
			.getArray()
			.filter(layerFilter)
			.forEach((layer) => {
				// only vector layers reach this
				const source = (layer as VectorLayer).getSource()
				const stampFeature = (feature: Feature) => {
					feature.set('_polarLayerId', layer.get('id'), true)
					;(feature.get('features') || []).forEach((feature) => {
						feature.set('_polarLayerId', layer.get('id'), true)
					})
				}
				if (source !== null) {
					// @ts-expect-error | Undocumented hook.
					source.geometryFunction =
						// prevents features from jumping due to invisible features "pulling"
						(feature: Feature) =>
							isVisible(feature) ? feature.getGeometry() : null
					teardownCallbacks.push(() => {
						// @ts-expect-error | Undocumented hook.
						source.geometryFunction = undefined
					})
					source.getFeatures().forEach((feature) => {
						stampFeature(feature)
					})
					listenerKeys.push(
						source.on('addfeature', (event) => {
							stampFeature(event.feature)
						})
					)
				}
				;(layer as VectorLayer).setStyle((feature) =>
					getStyle(feature as Feature, layer.get('id'), false, false)
				)
				const initialRenderOrder = (layer as VectorLayer).getRenderOrder()
				;(layer as VectorLayer).setRenderOrder(renderSouthernmostOnTop)
				teardownCallbacks.push(() => {
					;(layer as VectorLayer).setStyle(undefined)
					;(layer as VectorLayer).setRenderOrder(initialRenderOrder)
				})
			})

		listenerKeys.push(mainStore.map.on('pointermove', mapPointerMove))
		listenerKeys.push(mainStore.map.on('click', mapClick))

		// click leads to singleclick; if an element is selected,
		// to not let other plugins pick it up, something was already done with it
		listenerKeys.push(mainStore.map.on('singleclick', mapSingleClick))

		markerStyleFactory = new MarkerStyleFactory({
			initialization:
				mainStore.configuration.markers?.layers.map(({ id }) =>
					getLayerConfiguration(id)
				) ?? [],
			onChange: () => {
				mainStore.map.render()
			},
		})
	}

	function teardown() {
		listenerKeys.forEach((key) => {
			unByKey(key)
		})
		teardownCallbacks.forEach((callback) => {
			callback()
		})
		markerStyleFactory.destroy()
	}

	return {
		hoveredFeature,
		hoveredCluster,
		hoveredClusterFeatures,
		hoveredCoordinates,

		selectedFeature,
		selectedCluster,
		selectedClusterFeatures,
		selectedCoordinates,

		setup,
		teardown,
	}
})

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(useMarkerStore, import.meta.hot))
}
