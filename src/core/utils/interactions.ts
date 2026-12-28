import type { MapBrowserEvent } from 'ol'

import {
	noModifierKeys,
	platformModifierKeyOnly,
	primaryAction,
} from 'ol/events/condition'
import {
	DragPan,
	KeyboardPan,
	KeyboardZoom,
	MouseWheelZoom,
} from 'ol/interaction'

/**
 * Mouse:
 * - LeftHold: Pan
 * - CTRL/Command + Mousewheel: Zoom
 * - Mousewheel: Scroll page
 *
 * Touch, regardless of display size:
 * - 1 finger: Scroll page
 * - 2 fingers: Zoom/Pan
 *
 * @param hasPageSize - Whether the client fills the whole page, i.e. there is nothing around it to scroll.
 */
export function createPanAndZoomInteractions(hasPageSize: boolean) {
	if (hasPageSize) {
		return [new DragPan(), new MouseWheelZoom()]
	}
	return [
		new DragPan({
			condition: function (e) {
				// A pen only has a single contact point and is thus treated like a mouse.
				return (e.originalEvent as PointerEvent).pointerType === 'touch'
					? // @ts-expect-error | As the DragPan is added to the interactions of the map, the 'this' context of the condition function should always be defined.
						this.getPointerCount() > 1
					: noModifierKeys(e) && primaryAction(e)
			},
		}),
		new MouseWheelZoom({
			condition: platformModifierKeyOnly,
		}),
	]
}

/**
 * Modified version of `ol/events/condition.js#targetNotEditable` that is able
 * to correctly detect editable elements inside a ShadowDOM, as needed in this
 * situation.
 */
function targetNotEditable(mapBrowserEvent: MapBrowserEvent) {
	const target = mapBrowserEvent.originalEvent.composedPath()[0] as HTMLElement
	const { tagName } = target
	return (
		tagName !== 'INPUT' &&
		tagName !== 'SELECT' &&
		tagName !== 'TEXTAREA' &&
		!target.isContentEditable
	)
}

export const createKeyboardInteractions = () => [
	new KeyboardPan({ condition: targetNotEditable }),
	new KeyboardZoom({ condition: targetNotEditable }),
]
