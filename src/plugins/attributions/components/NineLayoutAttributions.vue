<template>
	<PolarPopover
		v-if="renderType === 'independent'"
		v-model:open="windowIsOpen"
		:hint="
			$t(($) => $.button.title, {
				ns: PluginId,
				context: windowIsOpen ? 'close' : 'open',
			})
		"
		:icon="mapInfoIcon"
		:layout-tag="configuration.layoutTag"
	>
		<AttributionContent />
	</PolarPopover>
	<AttributionContent v-else />
</template>

<script lang="ts" setup>
import { storeToRefs } from 'pinia'

import PolarPopover from '@/components/PolarPopover.vue'

import { useAttributionsStore } from '../store'
import { PluginId } from '../types'
import AttributionContent from './AttributionContent.vue'

const { configuration, mapInfoIcon, renderType, windowIsOpen } = storeToRefs(
	useAttributionsStore()
)
</script>
