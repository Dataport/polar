<template>
	<div
		id="polar-move-handle"
		ref="handleElement"
		tabindex="0"
		@keydown.stop="moveHandle($event.key)"
		@pointerdown.stop="startMoving"
	>
		<span class="kern-icon kern-icon--drag-handle" aria-hidden="true" />
		<div
			class="polar-move-handle-actions"
			:class="{ 'polar-move-handle-has-action-button': actionButton !== null }"
		>
			<component :is="actionButton" v-if="actionButton" />
			<KernButton
				class="kern-btn--tertiary"
				:icon="closeIcon"
				:label-sr-only="true"
				@click="close(true)"
			>
				{{ closeLabel }}
			</KernButton>
		</div>
		<component :is="component" />
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import KernButton from '@/components/kern/KernButton.vue'

import { useCoreStore } from '../stores'
import { useMoveHandleStore } from '../stores/moveHandle'

const minHeight = 0.1

let activePointerId: number | null = null
let initialCursorY = 0
let preMoveHandleTop = 0
let resizeObserver: null | ResizeObserver = null

const coreStore = useCoreStore()
const moveHandleStore = useMoveHandleStore()
const { deviceIsHorizontal } = storeToRefs(coreStore)
const { actionButton, closeLabel, closeIcon, component, top } =
	storeToRefs(moveHandleStore)

const handleElement = useTemplateRef<HTMLDivElement>('handleElement')

const isMoving = ref(false)
const maxHeight = ref(Number.MAX_SAFE_INTEGER)

onMounted(() => {
	const { clientHeight } = (coreStore.shadowRoot as ShadowRoot).host
	if (top.value === null) {
		top.value = clientHeight * 0.55
	}
	const handle = handleElement.value as HTMLDivElement
	handle.style.position = 'fixed'
	handle.style.width = '100%'
	handle.style['z-index'] = 3
	handle.style.left = '0'
	handle.style.top = `${calculateTop(top.value, clientHeight, maxHeight.value)}px`
	resizeObserver = new ResizeObserver(updateMaxHeight)
	resizeObserver.observe(handle)
	handle.focus()
	updateMaxHeight()
})
onBeforeUnmount(() => {
	if (resizeObserver !== null) {
		resizeObserver.disconnect()
		resizeObserver = null
	}
	top.value = null
})

// Fixes an issue if the orientation of a mobile device is changed while a plugin is open
watch(deviceIsHorizontal, (newValue) => {
	if (!newValue) {
		updateMaxHeight()
	}
})
watch(isMoving, (newValue) => {
	const handle = handleElement.value as HTMLDivElement
	handle.classList.toggle('polar-move-handle-is-moving', newValue)

	if (newValue) {
		document.addEventListener('pointermove', onMove)
		document.addEventListener('pointerup', onMoveEnd)
		document.addEventListener('pointercancel', onMoveEnd)
		return
	}
	document.removeEventListener('pointermove', onMove)
	document.removeEventListener('pointerup', onMoveEnd)
	document.removeEventListener('pointercancel', onMoveEnd)
})
watch(maxHeight, (newValue, oldValue) => {
	// reset position if content shrank
	if (newValue < oldValue) {
		savePreMoveHandleTop()
		setNewPosition(0)
	}
})

function close(userInteraction: boolean) {
	moveHandleStore.closeFunction(userInteraction)
	moveHandleStore.$reset()
}

function calculateTop(
	topValue: number,
	containerHeight: number,
	maxHeight: number
) {
	let newTop = topValue

	if (containerHeight - newTop < containerHeight * minHeight) {
		newTop = containerHeight - containerHeight * minHeight
	}
	if (containerHeight - newTop > containerHeight * maxHeight) {
		newTop = containerHeight - containerHeight * maxHeight
	}
	top.value = newTop
	return newTop
}

function moveHandle(key: string) {
	if (key === 'ArrowUp' || key === 'ArrowDown') {
		savePreMoveHandleTop()
		setNewPosition(key === 'ArrowUp' ? -5 : 5)
	}
}

function onMove({ clientX, clientY, pointerId }: PointerEvent) {
	if (pointerId !== activePointerId) {
		return
	}

	if (
		clientX < 0 ||
		clientX > window.innerWidth ||
		clientY < 0 ||
		clientY > window.innerHeight
	) {
		isMoving.value = false
	}
	setNewPosition(clientY - initialCursorY)
}

function onMoveEnd({ pointerId }: PointerEvent) {
	if (pointerId !== activePointerId) {
		return
	}
	activePointerId = null
	isMoving.value = false
}

function savePreMoveHandleTop() {
	preMoveHandleTop = (handleElement.value as HTMLDivElement).offsetTop
}

function setNewPosition(deltaY: number) {
	;(handleElement.value as HTMLDivElement).style.top = `${calculateTop(
		Math.round(preMoveHandleTop + deltaY),
		(coreStore.shadowRoot as ShadowRoot).host.clientHeight,
		maxHeight.value
	)}px`
}

function startMoving(event: PointerEvent) {
	// Only react to the first finger, the pen tip or the primary mouse button.
	if (!event.isPrimary || event.button !== 0) {
		return
	}
	activePointerId = event.pointerId
	initialCursorY = event.clientY
	savePreMoveHandleTop()
	isMoving.value = true
}

function updateMaxHeight() {
	maxHeight.value =
		(handleElement.value as HTMLDivElement).clientHeight /
		(coreStore.shadowRoot as ShadowRoot).host.clientHeight
}
</script>

<style scoped>
#polar-move-handle {
	position: static;
	height: auto;
	width: auto;
	display: flex;
	flex-direction: column;
	align-items: center;
	background: var(--kern-color-layout-background-default);
	cursor: ns-resize;
	/* Prevents native touch gestures (e.g. pull-to-refresh) while dragging. */
	touch-action: none;
	box-shadow:
		rgba(0, 0, 0, 0.3) 0 19px 38px,
		rgba(0, 0, 0, 0.22) 0 15px 12px;

	&:focus {
		outline: solid var(--kern-color-action-default);
		outline-offset: 0;
	}
}

.polar-move-handle-actions {
	display: flex;
	justify-content: flex-end;
	width: 100%;
	padding: 0 var(--kern-metric-space-small);
	margin-bottom: var(--kern-metric-space-small);
}

.polar-move-handle-has-action-button {
	justify-content: space-between;
}

.polar-move-handle-is-moving {
	-webkit-touch-callout: none;
	-webkit-user-select: none;
	-moz-user-select: none;
	-ms-user-select: none !important;
	user-select: none;
}

:deep(.kern-card) {
	box-shadow: none !important;
	width: 100%;
	border: none;
}
</style>
