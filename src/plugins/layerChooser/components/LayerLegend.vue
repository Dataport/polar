<template>
	<LayerInformationCard
		identifier="legend"
		id-name="openedLegendId"
		class="legend-card"
	>
		<label class="kern-label" for="polar-layer-chooser-legend-anchor">
			<!-- @vue-expect-error | legend.name is dynamic -->
			{{ $t(($) => $.legend.to, { name: $t(legend.name), ns: PluginId }) }}
		</label>
		<!-- @vue-expect-error | legend.name is dynamic -->
		<a
			id="polar-layer-chooser-legend-anchor"
			:href="legend.url"
			:aria-label="
				$t(($) => $.legend.to, { name: $t(legend.name), ns: PluginId })
			"
			target="_blank"
		>
			<!-- @vue-expect-error | legend.name is dynamic -->
			<img
				:src="legend.url"
				:alt="$t(($) => $.legend.to, { name: $t(legend.name), ns: PluginId })"
			/>
		</a>
	</LayerInformationCard>
</template>

<script setup lang="ts">
import type { LayerLegend } from '../types'

import { computed } from 'vue'

import { useLayerChooserStore } from '../store'
import { PluginId } from '../types'
import LayerInformationCard from './LayerInformationCard.vue'

const layerChooserStore = useLayerChooserStore()
const legend = computed(
	() =>
		layerChooserStore.layersWithLegends[
			layerChooserStore.openedLegendId
		] as LayerLegend
)
</script>

<style scoped>
.legend-card {
	overflow-y: scroll;
}
</style>
