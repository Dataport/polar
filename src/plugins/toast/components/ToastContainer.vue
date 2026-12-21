<template>
	<div v-if="layout === 'standard'" class="polar-plugin-toast-standard-layout">
		<ToastUI />
	</div>
	<div
		v-else-if="toasts.length"
		ref="container"
		popover="manual"
		class="polar-plugin-toast-container"
		:style="style"
	>
		<ToastUI />
	</div>
	<!--
		Announces each toast once, independent of re-showing the container.
		A new key replaces the node, so a repeated text is announced again.
	-->
	<div aria-live="assertive" class="kern-sr-only">
		<span :key="announcement.id">{{ announcement.text }}</span>
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
	computed,
	onBeforeUnmount,
	onMounted,
	ref,
	toValue,
	useTemplateRef,
	watch,
} from 'vue'

import { useFixedPosition } from '@/composables/useFixedPosition'
import { useCoreStore } from '@/core/stores'

import { useToastStore } from '../store'
import ToastUI from './ToastUI.vue'

const coreStore = useCoreStore()
const { layout, lightElement } = storeToRefs(coreStore)
const toastStore = useToastStore()
const { toasts } = storeToRefs(toastStore)

const container = useTemplateRef<HTMLElement>('container')

const margin = 'var(--kern-metric-space-small)'
const style = useFixedPosition(
	lightElement,
	computed(() => toasts.value.length > 0),
	(map) => ({
		left: `${map.left + map.width / 2}px`,
		maxWidth: `${map.width / 3}px`,
		...(toastStore.configuration.layoutTag === 'BOTTOM_MIDDLE'
			? {
					bottom: `calc(${document.documentElement.clientHeight - map.bottom}px + ${margin})`,
				}
			: { top: `calc(${map.top}px + ${margin})` }),
	})
)

const announcement = ref({ id: 0, text: '' })
watch(
	() => toasts.value.length,
	(length, oldLength = 0) => {
		if (length > oldLength) {
			announcement.value = {
				id: announcement.value.id + 1,
				text: toasts.value
					.slice(oldLength)
					.map(({ text }) => toValue(text))
					.join(' '),
			}
		}
	},
	{ immediate: true }
)

// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Not available in older browsers
watch(container, (element) => element?.showPopover?.())

/**
 * Windows opened later lie above the toasts, thus showing the toasts again puts them on top.
 * Doing so in a microtask after `beforetoggle` lets the order stay correct
 * as this happens before the window is rendered and the other windows are shown.
 * Other toast containers are ignored to prevent them from endlessly raising each other.
 */
function keepOnTop(event: Event) {
	if (
		(event as ToggleEvent).newState === 'open' &&
		!(event.target as Element).matches('.polar-plugin-toast-container')
	) {
		queueMicrotask(() => {
			container.value?.hidePopover()
			container.value?.showPopover()
		})
	}
}
onMounted(() =>
	coreStore.shadowRoot?.addEventListener('beforetoggle', keepOnTop, true)
)
onBeforeUnmount(() =>
	coreStore.shadowRoot?.removeEventListener('beforetoggle', keepOnTop, true)
)
</script>

<style scoped>
.polar-plugin-toast-standard-layout {
	position: absolute;
	z-index: 40;
	top: 0;
	left: var(--kern-metric-space-small);
	right: var(--kern-metric-space-small);

	@media (min-width: 50em) {
		left: 25%;
		right: 25%;
	}
}

/* Reset the browser's popover styles; `position` is set for browsers without the Popover API. */
.polar-plugin-toast-container {
	position: fixed;
	z-index: 1;
	inset: auto;
	transform: translateX(-50%);
	padding: 0;
	border: none;
	background: transparent;
	color: inherit;
	overflow: visible;
}
</style>
