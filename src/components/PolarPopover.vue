<template>
	<div ref="anchor" class="polar-popover">
		<PolarIconButton
			:active="open"
			:aria-expanded="open"
			:hint="hint"
			:icon="icon"
			:tooltip-position="layoutTag?.includes('RIGHT') ? 'left' : 'right'"
			@click="open = !open"
		/>
		<PolarWindow :open="open" :layout-tag="layoutTag" :anchor="anchor">
			<slot />
		</PolarWindow>
	</div>
</template>

<script setup lang="ts">
import type { PluginOptions } from '@/core'

import { useTemplateRef } from 'vue'

import PolarIconButton from '@/components/PolarIconButton.vue'
import PolarWindow from '@/components/PolarWindow.vue'

defineProps<{
	hint: string
	icon: string
	layoutTag?: PluginOptions['layoutTag']
}>()

const open = defineModel<boolean>('open', { default: false })

const anchor = useTemplateRef<HTMLElement>('anchor')
</script>

<style scoped>
/* Keeps the anchor as small as the button, even if a parent would stretch it. */
.polar-popover {
	width: fit-content;
	height: fit-content;
}
</style>
