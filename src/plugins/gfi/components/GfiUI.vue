<template>
	<component
		:is="windowed ? PolarWindow : PolarTemplate"
		v-if="
			gfiStore.renderType === 'iconMenu' ||
			gfiStore.features.length > 0 ||
			gfiStore.configuration.featureList
		"
		ref="gfiWindow"
		v-bind="
			windowed
				? { open: true, layoutTag: gfiStore.configuration.layoutTag }
				: {}
		"
	>
		<PolarCard
			id="polar-card-gfi"
			:class="{
				standard: coreStore.layout === 'standard',
				independent: gfiStore.renderType === 'independent',
			}"
		>
			<p
				v-if="
					gfiStore.features.length === 0 && !gfiStore.configuration.featureList
				"
				class="kern-body kern-body--small"
			>
				{{ $t(($) => $.noSelectedFeature, { ns: PluginId }) }}
			</p>
			<p
				v-else-if="!gfiStore.hasActiveWindowLayers"
				class="kern-body kern-body--small"
			>
				{{ $t(($) => $.noActiveLayer, { ns: PluginId }) }}
			</p>
			<GfiFeature
				v-else-if="gfiStore.feature"
				:auto-focus="mounted"
				:layer-id="gfiStore.feature.layerId"
			/>
			<GfiFeatureList v-else-if="gfiStore.configuration.featureList" />
		</PolarCard>
	</component>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'

import PolarCard from '@/components/PolarCard.vue'
import PolarTemplate from '@/components/PolarTemplate.vue'
import PolarWindow from '@/components/PolarWindow.vue'
import { useCoreStore } from '@/core/stores'

import { useGfiStore } from '../store'
import { PluginId } from '../types'
import GfiFeature from './GfiFeature.vue'
import GfiFeatureList from './GfiFeatureList.vue'

const coreStore = useCoreStore()
const gfiStore = useGfiStore()

const windowed = computed(
	() =>
		gfiStore.renderType === 'independent' && coreStore.layout === 'nineRegions'
)
// A newly selected feature moves the popover to the top
const gfiWindow = useTemplateRef<InstanceType<typeof PolarWindow>>('gfiWindow')
watch(
	() => gfiStore.feature,
	() => {
		if (windowed.value) {
			gfiWindow.value?.raise()
		}
	}
)

/*
 * Only becomes true after the initial render.
 * Needed, so the first button of GfiFeature is only focused when navigating
 * inside the plugin and not closing & opening the window.
 */
const mounted = ref(false)

onMounted(() => {
	mounted.value = true
})
</script>

<style scoped>
#polar-card-gfi {
	z-index: 1;

	&.standard {
		position: absolute;
	}

	&.independent {
		max-height: 80%;
		overflow: auto;
	}
}
</style>
