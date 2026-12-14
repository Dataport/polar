/**
 * @module \@polar/polar/plugins/loadingIndicator/store
 */

import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useCoreStore } from '@/core/stores'

const styles = [
	'KernLoader',
	'BasicLoader',
	'RingLoader',
	'RollerLoader',
	'CircleLoader',
	'SpinnerLoader',
] as const

export type LoaderStyles = (typeof styles)[number]

/**
 * @function
 *
 * Plugin store for the loading indicator.
 */

export const useLoadingIndicatorStore = defineStore(
	'plugins/loadingIndicator',
	() => {
		const loadKeys = ref(new Set<string>())
		const loaderStyle = ref<LoaderStyles | null>('KernLoader')
		const showLoader = computed(() => loadKeys.value.size > 0)

		function setupPlugin() {
			const configuredStyle =
				useCoreStore().configuration.loadingIndicator?.loaderStyle
			if (configuredStyle !== undefined) {
				setLoaderStyle(configuredStyle)
			}
		}
		function teardownPlugin() {
			setLoaderStyle('KernLoader')
		}

		function addLoadingKey(key: string) {
			loadKeys.value = new Set([...loadKeys.value, key])
		}

		function removeLoadingKey(key: string) {
			const newLoadKeys = new Set(loadKeys.value)
			newLoadKeys.delete(key)
			loadKeys.value = newLoadKeys
		}

		function setLoaderStyle(style: LoaderStyles | null) {
			if (style === null || styles.includes(style)) {
				loaderStyle.value = style
			} else {
				console.error(
					`Loader style ${style} does not exist. Using previous style (${loaderStyle.value}).`
				)
			}
		}

		return {
			/** The current loader style. */
			loaderStyle,

			/** Whether the loader should currently be shown. */
			showLoader,

			/**
			 * Adds a loading indicator with the given `key`.
			 *
			 * The `key` is a unique identifier used to keep track of the added loader
			 * via a Set. It can't be added multiple times, and removing it once always
			 * removes it altogether.
			 *
			 * The LoadingIndicator will usually be used for asynchronous code.
			 *
			 * @remarks
			 * It is advised to use a key like `{my-plugin-or-application-name}-{procedure-name}`
			 * to avoid name conflicts.
			 */
			addLoadingKey,

			/**
			 * Removes the loading indicator with the given `key`.
			 *
			 * @remarks
			 * This function **always has to be called in the `finally` section of your code**
			 * to prevent hanging loading indicators.
			 */
			removeLoadingKey,

			/**
			 * Change the loader style at runtime.
			 * Pass `null` to hide the loader.
			 */
			setLoaderStyle,

			/** @internal */
			setupPlugin,

			/** @internal */
			teardownPlugin,
		}
	}
)

if (import.meta.hot) {
	import.meta.hot.accept(
		acceptHMRUpdate(useLoadingIndicatorStore, import.meta.hot)
	)
}
