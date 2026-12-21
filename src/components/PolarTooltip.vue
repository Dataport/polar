<template>
	<div
		ref="wrapper"
		class="polar-tooltip-wrapper"
		@mouseenter="hoveredTooltip = wrapper"
		@mouseleave="hoveredTooltip = null"
		@focusin="focused = ($event.target as Element).matches(':focus-visible')"
		@focusout="focused = false"
	>
		<Transition name="polar-tooltip">
			<span
				v-if="visible"
				ref="tooltip"
				popover="manual"
				class="polar-tooltip"
				:class="{ 'polar-tooltip-covered': covered }"
				:style="style"
				aria-hidden="true"
			>
				{{ hint }}
			</span>
		</Transition>
		<slot />
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'

import { useFixedPosition } from '@/composables/useFixedPosition'
import { useKeepOnTop } from '@/composables/useKeepOnTop'
import { useCoreStore } from '@/core/stores'

const props = defineProps<{
	hint: string
	tooltipPosition?: 'left' | 'right'
}>()
const { hasSmallDisplay, hoveredTooltip } = storeToRefs(useCoreStore())

const wrapper = useTemplateRef<HTMLElement>('wrapper')
const tooltip = useTemplateRef<HTMLElement>('tooltip')

const focused = ref(false)
const hovered = computed(
	() => wrapper.value !== null && hoveredTooltip.value === wrapper.value
)
const visible = computed(
	() =>
		Boolean(props.tooltipPosition) &&
		!hasSmallDisplay.value &&
		(hovered.value || focused.value)
)
onBeforeUnmount(() => {
	if (hovered.value) {
		hoveredTooltip.value = null
	}
})

const gap = '0.75rem'
const style = useFixedPosition(
	wrapper,
	visible,
	({ top, height, left, right }) => ({
		top: `${top + height / 2}px`,
		...(props.tooltipPosition === 'left'
			? {
					right: `calc(${document.documentElement.clientWidth - left}px + ${gap})`,
				}
			: { left: `calc(${right}px + ${gap})` }),
	})
)

// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Not available in older browsers
watch(tooltip, (element) => element?.showPopover?.())
useKeepOnTop(tooltip, '.polar-tooltip, .polar-plugin-toast-container')

// Hides the tooltip of a focused button while it overlaps the tooltip of a hovered button.
// Waits a frame for both tooltips to be positioned.
const covered = ref(false)
watch([hoveredTooltip, tooltip], ([hoveredWrapper, ownTooltip]) =>
	requestAnimationFrame(() => {
		const hoveredRect = hoveredWrapper
			?.querySelector('.polar-tooltip')
			?.getBoundingClientRect()
		const ownRect = ownTooltip?.getBoundingClientRect()
		if (hovered.value || !hoveredRect || !ownRect) {
			covered.value = false
			return
		}
		covered.value =
			hoveredRect.left < ownRect.right &&
			ownRect.left < hoveredRect.right &&
			hoveredRect.top < ownRect.bottom &&
			ownRect.top < hoveredRect.bottom
	})
)
</script>

<style scoped>
.polar-tooltip-wrapper {
	display: flex;
	align-items: center;
	justify-content: center;

	.polar-tooltip {
		/* Reset the browser's popover styles; `position` is set for browsers without the Popover API. */
		position: fixed;
		inset: auto;
		margin: 0;
		transform: translateY(-50%);

		z-index: 42;
		padding: 5px 16px;
		font-family: sans-serif;
		background: #616161e6;
		color: #fff;
		border: 2px solid #fff;
		border-radius: 4px;
		font-size: 14px;
		line-height: 22px;
		white-space: nowrap;
		pointer-events: none;
		transition: opacity 250ms ease;
	}

	/* `-enter-from` and `-leave-to` are set by `<Transition name="polar-tooltip">`. */
	.polar-tooltip-enter-from,
	.polar-tooltip-leave-to,
	.polar-tooltip-covered {
		opacity: 0;
	}
}
</style>
