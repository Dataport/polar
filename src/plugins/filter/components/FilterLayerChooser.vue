<template>
	<div class="kern-form-input">
		<label class="kern-label" for="select">
			{{ $t(($) => $.chooseLayer, { ns: PluginId }) }}
		</label>
		<div class="kern-form-input__select-wrapper">
			<select v-model="selectModel" class="kern-form-input__select">
				<option
					v-for="layer of filterStore.layers"
					:key="layer.layerId"
					:value="layer.layerId"
				>
					{{ layer.layerConfiguration?.name || layer.layerId }}
				</option>
			</select>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useFilterStore } from '../store'
import { PluginId } from '../types'

const model = defineModel<string | null>({ required: true })
const selectModel = computed({
	get: () => model.value || '',
	set: (value) => {
		model.value = value || null
	},
})

const filterStore = useFilterStore()
</script>
