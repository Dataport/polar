import type { PlaceablePluginOptions } from '@/core'

/**
 * Plugin identifier.
 */
export const PluginId = 'fullscreen'

/**
 * Plugin options for fullscreen plugin.
 */
export interface FullscreenPluginOptions extends PlaceablePluginOptions {
	/**
	 * Defines the target container to show in fullscreen mode.
	 * This defaults to the web component (i.e., the map with its plugin controls).
	 *
	 * If a string is provided, it is interpreted as the `id` of an `HTMLElement` which is searched by `document.getElementById`.
	 * If no element with this `id` exists, an error is logged and the aforementioned default is used instead.
	 * For usage within Shadow DOMs, please provide the `HTMLElement` itself.
	 */
	targetContainer?: HTMLElement | string
}
