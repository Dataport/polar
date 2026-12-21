<template>
	<PolarTooltip
		:hint="$t(($) => $.slider, { ns: PluginId })"
		:tooltip-position="tooltipPosition"
	>
		<input
			v-model.number="zoomLevel"
			:class="{
				'polar-plugin-zoom-slider': true,
				'polar-plugin-zoom-slider-vertical': !renderHorizontal,
			}"
			type="range"
			:min="minimumZoomLevel"
			:max="maximumZoomLevel"
			:aria-label="$t(($) => $.slider, { ns: PluginId })"
		/>
	</PolarTooltip>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'

import PolarTooltip from '@/components/PolarTooltip.vue'

import { useZoomStore } from '../store'
import { PluginId } from '../types'

const {
	minimumZoomLevel,
	maximumZoomLevel,
	zoomLevel,
	renderHorizontal,
	tooltipPosition,
} = storeToRefs(useZoomStore())
</script>

<style scoped>
.polar-plugin-zoom-slider {
	inline-size: var(--kern-metric-dimension-5x-large);
}

.polar-plugin-zoom-slider:focus-visible {
	outline: solid var(--kern-color-action-default);
	outline-offset: 0;
	border-radius: var(--kern-metric-border-radius-default, 4px);
}

.polar-plugin-zoom-slider-vertical {
	writing-mode: vertical-lr;
	direction: rtl;
}
</style>
