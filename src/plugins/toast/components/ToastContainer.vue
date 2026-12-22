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
import { computed, onMounted, ref, toValue, useTemplateRef, watch } from 'vue'

import { useFixedPosition } from '@/composables/useFixedPosition'
import { useKeepOnTop } from '@/composables/useKeepOnTop'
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
function announce(from: number) {
	announcement.value = {
		id: announcement.value.id + 1,
		text: toasts.value
			.slice(from)
			.map(({ text }) => toValue(text))
			.join(' '),
	}
}
// Waiting a bit let's screenReaders catch up and read initially present toasts
let registered = false
onMounted(() =>
	setTimeout(() => {
		registered = true
		if (toasts.value.length) {
			announce(0)
		}
	}, 100)
)
watch(
	() => toasts.value.length,
	(length, oldLength) => {
		if (registered && length > oldLength) {
			announce(oldLength)
		}
	}
)

useKeepOnTop(container)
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
