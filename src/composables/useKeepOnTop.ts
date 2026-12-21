import type { Ref } from 'vue'

import { onBeforeUnmount, onMounted } from 'vue'

import { useCoreStore } from '@/core/stores'

/**
 * Keeps a shown popover above popovers that are opened later, e.g. windows.
 *
 * @param popover - Popover to keep on top.
 * @param ignore - Selector of popovers that do not move `popover` to the top,
 * e.g. other popovers kept on top, as they would otherwise endlessly raise each other.
 */
export function useKeepOnTop(
	popover: Ref<HTMLElement | null | undefined>,
	ignore: string
) {
	const coreStore = useCoreStore()

	/**
	 * Windows opened later lie above this popover, thus showing this popover again puts them on top.
	 * Doing so in a microtask after `beforetoggle` lets the order stay correct
	 * as this happens before the window is rendered and the other windows are shown.
	 * Listed popover containers are ignored to prevent them from endlessly raising each other.
	 */
	function keepOnTop(event: Event) {
		if (
			popover.value &&
			(event as ToggleEvent).newState === 'open' &&
			!(event.target as Element).matches(ignore)
		) {
			queueMicrotask(() => {
				popover.value?.hidePopover()
				popover.value?.showPopover()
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
