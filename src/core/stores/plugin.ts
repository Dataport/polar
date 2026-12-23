import type {
	BundledPluginId,
	BundledPluginStores,
	PluginContainer,
	PluginId,
	PluginOptions,
	PolarPluginStore,
} from '../types'

import i18next from 'i18next'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, markRaw, reactive } from 'vue'

import { mergeConfiguration } from '@/lib/mergeConfiguration'

import { useMainStore } from './main'

export const usePluginStore = defineStore('plugin', () => {
	const plugins = reactive<PluginContainer[]>([])
	const mainStore = useMainStore()

	const activePluginIds = computed(() => plugins.map((plugin) => plugin.id))

	function addPlugin(plugin: PluginContainer) {
		const { id, locales, options, storeModule } = plugin

		/* configuration merge – "options" are from client-code, "configuration"
		 * is from mapConfiguration object and thus overrides */
		const pluginConfiguration = mergeConfiguration(
			options || {},
			(mainStore.configuration[id] || {}) as PluginOptions
		)
		mainStore.configuration[id] = pluginConfiguration

		const store = storeModule?.(mainStore._instance)
		if (store && typeof store.setupPlugin === 'function') {
			store.setupPlugin()
		}

		if (locales) {
			locales.forEach((lng) => {
				i18next.addResourceBundle(lng.type, id, lng.resources, true)
			})
		}

		plugins.push({
			...plugin,
			// This is added for consistency. However, the options should be accessed via configuration.
			options: pluginConfiguration,
			...(plugin.component ? { component: markRaw(plugin.component) } : {}),
		})
	}

	function removePlugin(pluginId: string) {
		const pluginIndex = plugins.findIndex(({ id }) => id === pluginId)
		const plugin = plugins[pluginIndex]
		if (!plugin) {
			console.error(`Plugin "${pluginId}" not found.`)
			return
		}

		const store = plugin.storeModule?.(mainStore._instance)
		if (store) {
			if (typeof store.teardownPlugin === 'function') {
				store.teardownPlugin()
			}
			store.$dispose()
		}

		plugins.splice(pluginIndex, 1)
	}

	/**
	 * Runs `teardownPlugin` of every installed plugin.
	 * Used when the map is unmounted, as plugins may have side effects outside
	 * the map (e.g. geolocation watches or `window` event listeners).
	 */
	function teardownPlugins() {
		plugins.forEach((plugin) => {
			const store = plugin.storeModule?.(mainStore._instance)
			if (store && typeof store.teardownPlugin === 'function') {
				store.teardownPlugin()
			}
		})
	}

	function getPluginStore<T extends PluginId>(
		id: T
	): ReturnType<
		T extends BundledPluginId
			? BundledPluginStores<typeof id>
			: PolarPluginStore
	> | null {
		const plugin = plugins.find((plugin) => plugin.id === id)
		// @ts-expect-error | We trust that our internal IDs work.
		return plugin?.storeModule?.(mainStore._instance) || null
	}

	return {
		plugins,
		activePluginIds,
		addPlugin,
		removePlugin,
		teardownPlugins,
		getPluginStore,
	}
})

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(usePluginStore, import.meta.hot))
}

if (import.meta.vitest) {
	const { expect, test, vi } = import.meta.vitest
	const { createPinia, setActivePinia } = await import('pinia')
	const { saveInstance } = await import('../piniaPlugins/saveInstance')

	test('teardownPlugins runs teardownPlugin of every installed plugin', () => {
		const pinia = createPinia()
		pinia.use(saveInstance)
		setActivePinia(pinia)

		const teardownA = vi.fn()
		const teardownB = vi.fn()
		const useStoreA = defineStore('external-test-plugin-a', () => ({
			teardownPlugin: teardownA,
		}))
		const useStoreB = defineStore('external-test-plugin-b', () => ({
			teardownPlugin: teardownB,
		}))

		const store = usePluginStore()
		store.addPlugin({ id: 'external-test-plugin-a', storeModule: useStoreA })
		store.addPlugin({ id: 'external-test-plugin-b', storeModule: useStoreB })
		store.addPlugin({ id: 'external-test-plugin-c' })

		store.teardownPlugins()

		expect(teardownA).toHaveBeenCalledTimes(1)
		expect(teardownB).toHaveBeenCalledTimes(1)
	})
}
