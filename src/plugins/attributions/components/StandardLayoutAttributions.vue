<template>
	<AttributionContent
		v-if="windowIsOpen"
		class="polar-plugin-attributions-content"
	/>
	<button
		class="kern-btn kern-btn--tertiary"
		:class="{ 'kern-btn-active': windowIsOpen }"
		@click="toggleMapInfo"
	>
		<span class="kern-icon" :class="mapInfoIcon" aria-hidden="true" />
		<span class="kern-label kern-sr-only">
			{{
				$t(($) => $.button.title, {
					ns: PluginId,
					context: windowIsOpen ? 'close' : 'open',
				})
			}}
		</span>
	</button>
</template>

<script lang="ts" setup>
import { storeToRefs } from 'pinia'

import { useAttributionsStore } from '../store'
import { PluginId } from '../types'
import AttributionContent from './AttributionContent.vue'

const { mapInfoIcon, windowIsOpen } = storeToRefs(useAttributionsStore())

function toggleMapInfo() {
	windowIsOpen.value = !windowIsOpen.value
}
</script>

<style scoped>
.polar-plugin-attributions-content {
	position: absolute;
	bottom: 2.5rem;
	right: 0;
	margin: 0 var(--kern-metric-space-small);
}
.kern-btn {
	width: var(--kern-metric-dimension-large);
	min-height: var(--kern-metric-dimension-large);

	.kern-icon {
		color: var(--kern-color-action-default);
	}
}

.kern-btn-active {
	background: color-mix(
		in oklch,
		var(--kern-color-action-default) 12%,
		transparent
	);
}
</style>
