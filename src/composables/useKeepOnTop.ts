import type { Ref } from 'vue'

import { onBeforeUnmount, onMounted, watch } from 'vue'

import { useCoreStore } from '@/core/stores'

const marker = 'data-keep-on-top'

/**
 * Moves the given popover above all other popovers by showing it again.
 *
 * @param popover - Popover to move to the top.
 */
export function raise(popover: HTMLElement | null | undefined) {
	// Not available in older browsers and jsdom
	if (popover?.showPopover) {
		popover.hidePopover()
		popover.showPopover()
	}
}

/**
 * Shows a popover and keeps it above other popovers that are opened later, e.g. windows.
 * Other popover containers are ignored to prevent them from endlessly raising each other.
 *
 * @param popover - Popover to show and keep on top.
 */
export function useKeepOnTop(popover: Ref<HTMLElement | null | undefined>) {
	const coreStore = useCoreStore()

	watch(popover, (element) => {
		// Marked before being shown, so other popovers kept on top ignore its opening.
		element?.setAttribute(marker, '')
		// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Not available in older browsers
		element?.showPopover?.()
	})

	/**
	 * Windows opened later lie above this popover, thus showing this popover again puts them on top.
	 * Doing so in a microtask after `beforetoggle` lets the order stay correct
	 * as this happens before the window is rendered and the other windows are shown.
	 */
	function keepOnTop(event: Event) {
		if (
			popover.value &&
			(event as ToggleEvent).newState === 'open' &&
			!(event.target as Element).hasAttribute(marker)
		) {
			queueMicrotask(() => {
				raise(popover.value)
			})
		}
	}
	onMounted(() =>
		coreStore.shadowRoot?.addEventListener('beforetoggle', keepOnTop, true)
	)
	onBeforeUnmount(() =>
		coreStore.shadowRoot?.removeEventListener('beforetoggle', keepOnTop, true)
	)
}
