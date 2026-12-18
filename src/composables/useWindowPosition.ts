import type { CSSProperties, Ref } from 'vue'
import type { PluginOptions } from '@/core'

import { onScopeDispose, ref, watchPostEffect } from 'vue'

type Row = 'TOP' | 'MIDDLE' | 'BOTTOM'
type Column = 'LEFT' | 'MIDDLE' | 'RIGHT'

/**
 * Calculates offset, maximum size and translation of the window along one axis.
 *
 * @param region - Region of the anchor along this axis.
 * @param start - Left or top edge of the anchor.
 * @param end - Right or bottom edge of the anchor.
 * @param viewportSize - Width or height of the viewport.
 * @param opensBesideAnchor - Whether the window opens beside the anchor or aligned with it.
 */
function placeOnAxis(
	region: Row | Column,
	start: number,
	end: number,
	viewportSize: number,
	opensBesideAnchor: boolean
) {
	const margin = 'var(--kern-metric-space-small)'

	// The window is centered on the anchor and grows to both sides.
	if (region === 'MIDDLE') {
		const center = (start + end) / 2
		const halfSize = Math.min(center, viewportSize - center)
		return [
			`${center}px`,
			`max(0px, calc(2 * ${halfSize}px - 2 * ${margin}))`,
			'-50%',
		] as const
	}

	// The window starts at the anchor and grows towards the opposite edge of the viewport.
	const fromStart = region === 'LEFT' || region === 'TOP'
	const nearSide = fromStart ? start : viewportSize - end
	const farSide = fromStart ? end : viewportSize - start
	const offset = `max(${margin}, ${
		opensBesideAnchor ? `calc(${farSide}px + ${margin})` : `${nearSide}px`
	})`
	return [
		offset,
		`max(0px, calc(${viewportSize}px - ${offset} - ${margin}))`,
		'0',
	] as const
}

/**
 * Calculates the fixed position and the maximum size of a window that grows
 * away from its anchor depending on the region the anchor is placed in.
 *
 * Windows in a corner region grow diagonally away from the anchor (e.g.
 * `TOP_LEFT` grows to the right and down). Windows in the middle of an edge
 * grow away from that edge and to both sides perpendicular to it (e.g.
 * `MIDDLE_LEFT` grows to the right, up and down). The window never exceeds
 * the viewport. Content that does not fit has to scroll.
 *
 * @param anchor - Bounding rectangle of the element the window belongs to.
 * @param layoutTag - Region the anchor is placed in.
 * @param width - Width of the viewport.
 * @param height - Height of the viewport.
 * @param opensBelowOrAboveAnchor - Opens the window below or above the anchor instead of beside it.
 * @returns CSS properties for a window with `position: fixed`.
 */
function getWindowPosition(
	anchor: DOMRect,
	layoutTag: `${Row}_${Column}`,
	width: number,
	height: number,
	opensBelowOrAboveAnchor = false
): CSSProperties {
	const [row, column] = layoutTag.split('_') as [Row, Column]
	opensBelowOrAboveAnchor ||= column === 'MIDDLE'
	const [x, maxWidth, translateX] = placeOnAxis(
		column,
		anchor.left,
		anchor.right,
		width,
		!opensBelowOrAboveAnchor
	)
	const [y, maxHeight, translateY] = placeOnAxis(
		row,
		anchor.top,
		anchor.bottom,
		height,
		opensBelowOrAboveAnchor
	)

	return {
		[column === 'RIGHT' ? 'right' : 'left']: x,
		[row === 'BOTTOM' ? 'bottom' : 'top']: y,
		maxWidth,
		maxHeight,
		transform: `translate(${translateX}, ${translateY})`,
	}
}

/**
 * Keeps the position of a window that grows away from its anchor up to date
 * while the window is open.
 *
 * @param anchor - Element the window belongs to, e.g. the button opening it.
 * @param layoutTag - Region the anchor is placed in.
 * @param open - Whether the window is currently shown.
 * @param opensBelowOrAboveAnchor - Opens the window below or above the anchor instead of beside it.
 */
export function useWindowPosition(
	anchor: Ref<HTMLElement | null | undefined>,
	layoutTag: Ref<PluginOptions['layoutTag']>,
	open: Ref<boolean>,
	opensBelowOrAboveAnchor: Ref<boolean>
) {
	if (layoutTag.value === 'MIDDLE_MIDDLE') {
		console.warn(
			'Windows that are opened from MIDDLE_MIDDLE are not supported. Their placement is undefined.'
		)
	}

	const style = ref<CSSProperties>({})

	function update() {
		if (!open.value || !anchor.value || !layoutTag.value) {
			return
		}
		style.value = getWindowPosition(
			anchor.value.getBoundingClientRect(),
			layoutTag.value,
			document.documentElement.clientWidth,
			document.documentElement.clientHeight,
			opensBelowOrAboveAnchor.value
		)
	}
	// If open, anchor or even layoutTag changes, this calls update
	watchPostEffect(update)
	addEventListener('resize', update)
	addEventListener('scroll', update, { capture: true, passive: true })
	onScopeDispose(() => {
		removeEventListener('resize', update)
		removeEventListener('scroll', update, { capture: true })
	})

	return style
}

if (import.meta.vitest) {
	const { expect, test, vi } = import.meta.vitest
	const { effectScope, nextTick } = await import('vue')

	const margin = 'var(--kern-metric-space-small)'
	const startAt50 = `max(${margin}, calc(50px + ${margin}))`

	test.for([
		{
			layoutTag: 'TOP_LEFT',
			anchor: new DOMRect(10, 10, 40, 40),
			expected: {
				left: startAt50,
				maxWidth: `max(0px, calc(1000px - ${startAt50} - ${margin}))`,
				top: `max(${margin}, 10px)`,
				maxHeight: `max(0px, calc(800px - max(${margin}, 10px) - ${margin}))`,
				transform: 'translate(0, 0)',
			},
		},
		{
			layoutTag: 'BOTTOM_RIGHT',
			anchor: new DOMRect(950, 750, 40, 40),
			expected: {
				right: startAt50,
				maxWidth: `max(0px, calc(1000px - ${startAt50} - ${margin}))`,
				bottom: `max(${margin}, 10px)`,
				maxHeight: `max(0px, calc(800px - max(${margin}, 10px) - ${margin}))`,
				transform: 'translate(0, 0)',
			},
		},
		{
			layoutTag: 'TOP_MIDDLE',
			anchor: new DOMRect(480, 10, 40, 40),
			expected: {
				left: '500px',
				maxWidth: `max(0px, calc(2 * 500px - 2 * ${margin}))`,
				top: startAt50,
				maxHeight: `max(0px, calc(800px - ${startAt50} - ${margin}))`,
				transform: 'translate(-50%, 0)',
			},
		},
		{
			layoutTag: 'BOTTOM_MIDDLE',
			anchor: new DOMRect(480, 750, 40, 40),
			expected: {
				left: '500px',
				maxWidth: `max(0px, calc(2 * 500px - 2 * ${margin}))`,
				bottom: startAt50,
				maxHeight: `max(0px, calc(800px - ${startAt50} - ${margin}))`,
				transform: 'translate(-50%, 0)',
			},
		},
		{
			layoutTag: 'MIDDLE_LEFT',
			anchor: new DOMRect(10, 100, 40, 40),
			expected: {
				left: startAt50,
				maxWidth: `max(0px, calc(1000px - ${startAt50} - ${margin}))`,
				top: '120px',
				maxHeight: `max(0px, calc(2 * 120px - 2 * ${margin}))`,
				transform: 'translate(0, -50%)',
			},
		},
	] as const)(
		'a window in $layoutTag grows away from its anchor',
		({ layoutTag, anchor, expected }) => {
			expect(getWindowPosition(anchor, layoutTag, 1000, 800)).toEqual(expected)
		}
	)

	test('a window in TOP_RIGHT can open below a row of buttons, aligned with its right edge', () => {
		expect(
			getWindowPosition(
				new DOMRect(800, 10, 190, 40),
				'TOP_RIGHT',
				1000,
				800,
				true
			)
		).toEqual(
			expect.objectContaining({ right: `max(${margin}, 10px)`, top: startAt50 })
		)
	})

	test('a window keeps its distance to the viewport if its anchor is partially scrolled out', () => {
		expect(
			getWindowPosition(new DOMRect(10, -20, 40, 40), 'TOP_LEFT', 1000, 800)
		).toEqual(expect.objectContaining({ top: `max(${margin}, -20px)` }))
	})

	test('the position is only calculated while the window is open', async () => {
		const open = ref(false)
		const scope = effectScope()
		const style = scope.run(() =>
			useWindowPosition(
				ref(document.createElement('button')),
				ref('TOP_LEFT' as const),
				open,
				ref(false)
			)
		)

		await nextTick()
		expect(style?.value).toEqual({})

		open.value = true
		await nextTick()
		expect(style?.value).toEqual(
			expect.objectContaining({ left: `max(${margin}, calc(0px + ${margin}))` })
		)
		scope.stop()
	})

	test('a window in MIDDLE_MIDDLE leads to a warning', () => {
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
		const scope = effectScope()
		scope.run(() =>
			useWindowPosition(
				ref(null),
				ref('MIDDLE_MIDDLE' as const),
				ref(false),
				ref(false)
			)
		)
		expect(warnSpy).toHaveBeenCalled()
		scope.stop()
	})
}
