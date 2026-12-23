<template>
	<span v-if="!anchor" ref="marker" />
	<div
		v-if="open"
		ref="window"
		popover="manual"
		class="polar-window"
		:style="style"
	>
		<slot />
	</div>
</template>

<script setup lang="ts">
import type { PluginOptions } from '@/core'

import { computed, toRef, useTemplateRef, watch } from 'vue'

import { raise } from '@/composables/useKeepOnTop'
import { useWindowPosition } from '@/composables/useWindowPosition'

const props = defineProps<{
	/** Whether the window is currently open. */
	open: boolean

	/**
	 * Region the window is opened from.
	 * Determines the direction it grows in.
	 */
	layoutTag?: PluginOptions['layoutTag']

	/**
	 * Element the window grows away from, e.g. the button opening it.
	 * If not given, the window grows away from the place it is rendered at.
	 */
	anchor?: HTMLElement | null

	/** Alternatively open the content above or below the anchor. */
	opensBelowOrAboveAnchor?: boolean
}>()

const marker = useTemplateRef<HTMLElement>('marker')
const windowElement = useTemplateRef<HTMLElement>('window')

const style = useWindowPosition(
	computed(() => props.anchor ?? marker.value),
	toRef(props, 'layoutTag'),
	toRef(props, 'open'),
	toRef(props, 'opensBelowOrAboveAnchor')
)

watch(windowElement, (element) => {
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Not available in older browsers and jsdom
	element?.showPopover?.()
})

defineExpose({
	/** Moves the windowElement above all other windows. */
	raise() {
		raise(windowElement.value)
	},
})
</script>

<style scoped>
/*
 * Reset the browser's popover styles; the position is set via `style`.
 * `position` and `overflow` are set explicitly for browsers without the Popover API.
 */
.polar-window {
	position: fixed;
	inset: auto;
	padding: 0;
	border: none;
	background: transparent;
	color: inherit;
	overflow: auto;
}
</style>
