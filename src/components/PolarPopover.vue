<template>
	<div ref="anchor" class="polar-popover">
		<PolarIconButton
			:active="open"
			:aria-expanded="open"
			:hint="hint"
			:icon="icon"
			:tooltip-position="spaceDirection"
			@click="open = !open"
		/>
		<PolarWindow :open="open" :layout-tag="layoutTag" :anchor="anchor">
			<slot />
		</PolarWindow>
	</div>
</template>

<script setup lang="ts">
import type { PluginOptions } from '@/core'

import { computed, useTemplateRef } from 'vue'

import PolarIconButton from '@/components/PolarIconButton.vue'
import PolarWindow from '@/components/PolarWindow.vue'
import { useSpaceDetector } from '@/composables/spaceDetector'

const props = defineProps<{
	hint: string
	icon: string
	layoutTag?: PluginOptions['layoutTag']
}>()

const open = defineModel<boolean>('open', { default: false })

const anchor = useTemplateRef<HTMLElement>('anchor')
const { spaceDirection } = useSpaceDetector(
	computed(() => ({ layoutTag: props.layoutTag }))
)
</script>

<style scoped>
/* Keeps the anchor as small as the button, even if a parent would stretch it. */
.polar-popover {
	width: fit-content;
	height: fit-content;
}
</style>
