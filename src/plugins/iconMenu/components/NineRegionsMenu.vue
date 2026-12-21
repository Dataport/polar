<template>
	<component
		:is="asList ? 'ul' : 'div'"
		ref="menu"
		class="polar-plugin-icon-menu-list"
		:class="{
			'polar-plugin-icon-menu-list-horizontal': horizontal,
			'polar-plugin-icon-menu-list-at-end': atEnd,
		}"
	>
		<component
			:is="asList ? 'li' : 'div'"
			v-for="(item, index) of menus"
			:key="index"
		>
			<component
				:is="item.plugin.component"
				v-if="
					'icon' in item
						? typeof item.icon === 'undefined'
						: typeof item.plugin.icon === 'undefined'
				"
			/>
			<template v-else>
				<component
					:is="buttonComponent"
					v-if="buttonComponent"
					:id="item.plugin.id"
					:icon="'icon' in item ? item.icon : item.plugin.icon"
					:hint="
						$t(($) => $.hints[item.plugin.id], {
							ns: PluginId,
						})
					"
				/>
				<NineRegionsButton
					v-else
					:id="item.plugin.id"
					:icon="('icon' in item ? item.icon : item.plugin.icon) ?? ''"
					:hint="
						$t(($) => $.hints[item.plugin.id], {
							ns: PluginId,
						})
					"
				/>
				<!-- Content is otherwise displayed in MoveHandle of the core. -->
				<PolarWindow
					:open="open === item.plugin.id && (!hasWindowSize || !hasSmallWidth)"
					:layout-tag="layoutTag"
					:anchor="
						item.anchorToButton ? (menu?.children[index] as HTMLElement) : menu
					"
					:opens-below-or-above-anchor="horizontal"
				>
					<component :is="item.plugin.component" />
				</PolarWindow>
			</template>
		</component>
	</component>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, useTemplateRef } from 'vue'

import PolarWindow from '@/components/PolarWindow.vue'
import { useCoreStore } from '@/core/stores'

import { useIconMenuStore } from '../store'
import { PluginId } from '../types'
import NineRegionsButton from './NineRegionsButton.vue'

const iconMenuStore = useIconMenuStore()
const { deviceIsHorizontal, hasSmallWidth, hasWindowSize } =
	storeToRefs(useCoreStore())
const { buttonComponent, layoutTag, open } = storeToRefs(iconMenuStore)

const menu = useTemplateRef<HTMLElement>('menu')

const menus = computed(() => iconMenuStore.visibleMenus.flat())
const asList = computed(() => menus.value.length > 1)
// With MIDDLE_LEFT or MIDDLE_RIGHT, the buttons stay vertical even if the device is horizontal
const horizontal = computed(
	() =>
		layoutTag.value?.endsWith('_MIDDLE') ||
		(deviceIsHorizontal.value && !layoutTag.value?.startsWith('MIDDLE_'))
)
// Entries start at the map's edge so e.g. zoom grows away from the edge
const atEnd = computed(() =>
	horizontal.value
		? layoutTag.value?.startsWith('BOTTOM_')
		: layoutTag.value?.endsWith('_RIGHT')
)
</script>

<style scoped>
.polar-plugin-icon-menu-list {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: var(--kern-metric-space-small);
	list-style: none;
	padding: 0;
	margin: 0;

	&.polar-plugin-icon-menu-list-horizontal {
		flex-direction: row;
	}

	&.polar-plugin-icon-menu-list-at-end {
		align-items: flex-end;
	}

	/* Entries whose plugin currently renders nothing should not add a gap */
	& > :empty {
		display: none;
	}
}
</style>
