<template>
	<transition name="fade">
		<div v-if="message" class="polar-map-overlay">
			{{ message }}
		</div>
	</transition>
</template>

<script setup lang="ts">
import type { Ref, WatchHandle } from 'vue'

import { ref, watch } from 'vue'

const message = ref('')
const messageWatcher = ref<WatchHandle | null>(null)
const conditionWatcher = ref<WatchHandle | null>(null)
const hideMessageTimeout = ref<ReturnType<typeof setTimeout> | null>(null)

function hide() {
	if (messageWatcher.value) {
		messageWatcher.value()
	}
	message.value = ''
	if (conditionWatcher.value) {
		conditionWatcher.value()
	}
	if (hideMessageTimeout.value) {
		clearTimeout(hideMessageTimeout.value)
	}
}

function show(
	messageText: Ref<string>,
	condition: Ref<boolean> | null = null,
	displayTime: number = 2000
) {
	hide()

	messageWatcher.value = watch(
		messageText,
		(value) => {
			message.value = value
		},
		{ immediate: true }
	)

	if (condition) {
		conditionWatcher.value = watch(
			condition,
			(value) => {
				if (!value) {
					hide()
				}
			},
			{ immediate: true }
		)
	}

	if (displayTime > 0) {
		hideMessageTimeout.value = setTimeout(hide, displayTime)
	}
}

defineExpose({
	show,
	hide,
})
</script>

<style scoped>
.polar-map-overlay {
	position: absolute;
	display: flex;
	justify-content: center;
	align-items: center;
	width: 100%;
	height: 100%;
	z-index: 42;
	font-size: var(--kern-typography-font-size-large-static);
	text-align: center;
	color: white;
	background-color: rgba(0, 0, 0, 0.45);
	pointer-events: none;
	border-radius: var(--kern-metric-border-radius-large);
}

.fade-enter-active,
.fade-leave-active {
	transition: opacity 0.5s;
}

.fade-enter,
.fade-leave-to {
	opacity: 0;
}
</style>
