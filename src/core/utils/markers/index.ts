/*
 * This file contains a lot of optimization effort and safety nets to keep the
 * markers without jitter and bugs while also maintaining acceptable render
 * speed for the map. Avoid touching.
 */

import type {
	MarkerLayer,
	MarkerStyle,
	MarkerSVGConfig,
	TextPosition,
} from '../../types'

import Icon from 'ol/style/Icon'
import Style from 'ol/style/Style'

import { getSVGConfig } from './getSvgConfig'
import { makeMultiMarkerSvg, makeSingleMarkerSvg } from './svgBuilder'

/**
 * Container object to hold rasterized markers.
 * Markers are rasterized for efficiency: Each print is expensive and would've
 * to be repeated per render. Pre-rasterizing makes that cheaper. Think of a
 * "stamp" that can be reused.
 */
interface RasterizedMarker {
	// canvas with the "stamp" for re-use
	canvas: HTMLCanvasElement
	// whether the image is already rasterized (async procedure)
	loaded: boolean
}

/**
 * Ready-made style that contains the rasterized marker with a number imprinted
 * on it. Marker and text must not be given as separate styles or jitter is
 * guaranteed since OL oftentimes rounds them in different directions during
 * panning. Look closely at
 * https://openlayers.org/en/latest/examples/clusters-dynamic.html
 * for an example. Jitter is not-so-noticeable there, but was very noticeable
 * with the marker and number used here.
 *
 * Marker and number are rendered in separate steps to save time on the shadow
 * rendering of the marker itself, which is quite expensive.
 */
interface NumberedStyle {
	// (re)draws marker and number if the marker is ready; called on creation, marker load, and font load
	redraw: () => void
	// ready-made style for use
	style: Style
}

const fontSize = 18 // as per design
const textStrokeWidth = 3 // looked acceptable in edge cases (visual readability)
const maxNumberedStyles = 512 // arbitrary limit per marker style to save RAM on long-running clients on high DPI devices, assuming this amount will never be visible at the same time

function getSize(style: MarkerStyle, count: number) {
	return count > 1 ? style.clusterSize : style.size
}

function getShapeKey(count: number, displayFeatureCount: boolean) {
	return count === 1
		? 'single'
		: displayFeatureCount
			? `multi:${String(count).length}`
			: 'multi'
}

function getSubMap<K, V>(
	map: Map<MarkerStyle, Map<K, V>>,
	style: MarkerStyle
): Map<K, V> {
	let subMap = map.get(style)
	if (!subMap) {
		subMap = new Map()
		map.set(style, subMap)
	}
	return subMap
}

function getViewBoxSize(config: MarkerSVGConfig) {
	const [, , width, height] = config.viewBox.split(' ').map(Number)
	return [width, height] as [number, number]
}

function getViewBoxScale(config: MarkerSVGConfig, canvas: HTMLCanvasElement) {
	const [width, height] = getViewBoxSize(config)
	return Math.min(canvas.width / width, canvas.height / height)
}

function viewBoxToCanvas(
	config: MarkerSVGConfig,
	canvas: HTMLCanvasElement,
	{ x, y }: TextPosition
): [number, number] {
	const [width, height] = getViewBoxSize(config)
	const scale = getViewBoxScale(config, canvas)
	return [
		(canvas.width - width * scale) / 2 + x * scale,
		(canvas.height - height * scale) / 2 + y * scale,
	]
}

function createStyle(
	canvas: HTMLCanvasElement,
	style: MarkerStyle,
	count: number,
	displayFeatureCount: boolean
) {
	const config = getSVGConfig(count, displayFeatureCount)
	const [x, y] = viewBoxToCanvas(config, canvas, config.tipPosition)
	return new Style({
		image: new Icon({
			img: canvas,
			anchor: [x / canvas.width, y / canvas.height],
			scale: getSize(style, count)[0] / canvas.width,
		}),
	})
}

function drawNumberedMarker(
	canvas: HTMLCanvasElement,
	markerCanvas: HTMLCanvasElement,
	style: MarkerStyle,
	count: number
) {
	const context = canvas.getContext('2d')
	if (!context) {
		return
	}
	const config = getSVGConfig(count, true)
	const [x, y] = viewBoxToCanvas(config, canvas, config.textPosition)
	const scale = getViewBoxScale(config, canvas)
	const text = String(count)
	context.clearRect(0, 0, canvas.width, canvas.height)
	context.drawImage(markerCanvas, 0, 0)
	context.font = `400 ${fontSize * scale}px "Fira Sans", sans-serif`
	context.textAlign = 'center'
	context.textBaseline = 'alphabetic'
	// fill and stroke reversed; they're supposed to contrast, and this way, are readable
	if (typeof style.fill === 'string') {
		// stroke used when possible for numbers to be readable atop neighbour graphics
		context.lineJoin = 'round'
		context.lineCap = 'round'
		context.lineWidth = textStrokeWidth * scale
		context.strokeStyle = style.fill
		context.strokeText(text, x, y)
	}
	context.fillStyle = style.stroke
	context.fillText(text, x, y)
}

function updateNumberedStyles(
	numberedStyles: Map<number, NumberedStyle>,
	count: number,
	style: NumberedStyle
) {
	/* add item respectively refresh its least-recently-used position
	 * surprisingly, maps actually keep insertion order */
	numberedStyles.delete(count)
	numberedStyles.set(count, style)

	// trash least-recently-used to bound memory usage (if exceeding)
	if (numberedStyles.size > maxNumberedStyles) {
		numberedStyles.delete(numberedStyles.keys().next().value as number)
	}
}

/**
 * Factory for POLAR\@3 style markers.
 *
 * Marker SVGs (expensive, async) are rasterized once per style and shape.
 * Cluster markers that display their count are drawn synchronously from such
 * a rasterized marker plus the count onto a single canvas, so OpenLayers
 * positions marker and number as one image to prevent jitter. Lots of
 * memoization to keep things running smoothly.
 */
export class MarkerStyleFactory {
	#onChange: () => void

	#rasterizedMarkers = new Map<MarkerStyle, Map<string, RasterizedMarker>>()
	#unnumberedStyles = new Map<MarkerStyle, Map<string, Style>>()
	#numberedStyles = new Map<MarkerStyle, Map<number, NumberedStyle>>()

	constructor(options: {
		/** Known marker layers should be initialized at class instantiation to prevent asynchronous rasterization oddities. If not initialized, markers will flicker on first hover if onChange rerenders the map, and may potentially even stay invisible on first hover if onChange does not. */
		initialization: MarkerLayer[]

		/** Called when already handed out styles changed visually. Can e.g. be used to force a rerender. This is merely a safety net for unexpectedly large features (6+ digits), styles added at run-time, and unexpected loading order. It will mostly change nothing. */
		onChange?: () => void
	}) {
		this.#onChange = options.onChange ?? (() => {})

		// numbers drawn before the web font was ready would otherwise keep the fallback font (may also fire initially on unrelated fonts)
		document.fonts.addEventListener('loadingdone', this.#redrawNumberedStyles)

		// This is a hack to ensure that newly added styles to MarkerLayer produce an error if they're not added here, too; ultimately, only styleKeys are relevant, which shall contain all style names possible in a MarkerLayer
		const styleKeyRecord: Record<
			Exclude<keyof MarkerLayer, 'id' | 'isSelectable'>,
			'hax'
		> = {
			defaultStyle: 'hax',
			hoverStyle: 'hax',
			selectionStyle: 'hax',
			unselectableStyle: 'hax',
		}
		const styleKeys = Object.keys(
			styleKeyRecord
		) as (keyof typeof styleKeyRecord)[]

		// covers all base scenarios (single, multi, 1 to 5 digits)
		const prerenders = [1, 2, 10, 100, 1000, 10000]

		options.initialization.forEach((markerLayer) => {
			styleKeys.forEach((styleKey) => {
				prerenders.forEach((count) => {
					// rasterize all base scenarios (async) before they're needed or else they might be missing on first render, resulting in marker flicker or marker invisibility
					this.#getRasterizedMarker(markerLayer[styleKey], count, false)
					this.#getRasterizedMarker(markerLayer[styleKey], count, true)
				})
			})
		})
	}

	#rasterize(
		style: MarkerStyle,
		count: number,
		displayFeatureCount: boolean
	): RasterizedMarker {
		const [width, height] = getSize(style, count)
		const pixelRatio = window.devicePixelRatio || 1
		const canvas = document.createElement('canvas')
		canvas.width = width * pixelRatio
		canvas.height = height * pixelRatio
		const marker: RasterizedMarker = { canvas, loaded: false }
		const image = new Image()
		image.onload = () => {
			canvas
				.getContext('2d')
				?.drawImage(image, 0, 0, canvas.width, canvas.height)
			marker.loaded = true
			// in case numbers were requested before markers were ready (edgiest of cases)
			this.#redrawNumberedStyles()
		}
		image.src =
			count > 1
				? makeMultiMarkerSvg(
						{ ...style, clusterCount: count },
						displayFeatureCount
					)
				: makeSingleMarkerSvg(style, count, displayFeatureCount)
		return marker
	}

	#getRasterizedMarker(
		style: MarkerStyle,
		count: number,
		displayFeatureCount: boolean
	) {
		const markers = getSubMap(this.#rasterizedMarkers, style)
		const key = getShapeKey(count, displayFeatureCount)
		let marker = markers.get(key)

		if (!marker) {
			marker = this.#rasterize(style, count, displayFeatureCount)
			markers.set(key, marker)
		}

		return marker
	}

	#createNumberedStyle(style: MarkerStyle, count: number): NumberedStyle {
		const marker = this.#getRasterizedMarker(style, count, true)
		const canvas = document.createElement('canvas')
		canvas.width = marker.canvas.width
		canvas.height = marker.canvas.height
		const numberedStyle: NumberedStyle = {
			style: createStyle(canvas, style, count, true),
			redraw: () => {
				if (marker.loaded) {
					drawNumberedMarker(canvas, marker.canvas, style, count)
				}
			},
		}

		numberedStyle.redraw()
		return numberedStyle
	}

	#redrawNumberedStyles = () => {
		this.#numberedStyles.forEach((styles) => {
			styles.forEach(({ redraw }) => {
				redraw()
			})
		})
		this.#onChange()
	}

	#getNumberedStyle(style: MarkerStyle, count: number) {
		const styles = getSubMap(this.#numberedStyles, style)
		const numberedStyle =
			styles.get(count) ?? this.#createNumberedStyle(style, count)

		updateNumberedStyles(styles, count, numberedStyle)

		return numberedStyle.style
	}

	#getUnnumberedStyle(
		style: MarkerStyle,
		count: number,
		displayFeatureCount: boolean
	) {
		const styles = getSubMap(this.#unnumberedStyles, style)
		const key = getShapeKey(count, displayFeatureCount)
		let unnumberedStyle = styles.get(key)

		if (!unnumberedStyle) {
			unnumberedStyle = createStyle(
				this.#getRasterizedMarker(style, count, displayFeatureCount).canvas,
				style,
				count,
				displayFeatureCount
			)
			styles.set(key, unnumberedStyle)
		}

		return unnumberedStyle
	}

	/**
	 * Memoizing marker-style getter.
	 */
	buildMarkerStyle(
		markerStyle: MarkerStyle,
		count: number,
		displayFeatureCount: boolean
	): Style {
		if (count > 1 && displayFeatureCount) {
			return this.#getNumberedStyle(markerStyle, count)
		}

		return this.#getUnnumberedStyle(markerStyle, count, displayFeatureCount)
	}

	/**
	 * Removes global listeners. Call when the factory is no longer used.
	 */
	destroy() {
		document.fonts.removeEventListener(
			'loadingdone',
			this.#redrawNumberedStyles
		)
	}
}
