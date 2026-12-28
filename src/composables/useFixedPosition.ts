import type { CSSProperties, Ref } from 'vue'

import { onScopeDispose, ref, watchPostEffect } from 'vue'

/**
 * Keeps the style of an element with `position: fixed` up to date.
 *
 * @param reference - Element the position is calculated from.
 * @param active - Whether the position is currently needed.
 * @param calculate - Calculates the style from the bounding rectangle of `reference`.
 */
export function useFixedPosition(
	reference: Ref<HTMLElement | null | undefined>,
	active: Ref<boolean>,
	calculate: (rect: DOMRect) => CSSProperties
) {
	const style = ref<CSSProperties>({})

	function update() {
		if (active.value && reference.value) {
			style.value = calculate(reference.value.getBoundingClientRect())
		}
	}
	// Reactive values read in `update`, including those in `calculate`, trigger it again.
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
	const { expect, test } = import.meta.vitest
	const { effectScope, nextTick } = await import('vue')

	test('the position is only calculated while active', async () => {
		const active = ref(false)
		const scope = effectScope()
		const style = scope.run(() =>
			useFixedPosition(ref(document.createElement('div')), active, (rect) => ({
				top: `${rect.top}px`,
			}))
		)

		await nextTick()
		expect(style?.value).toEqual({})

		active.value = true
		await nextTick()
		expect(style?.value).toEqual({ top: '0px' })
		scope.stop()
	})
}
