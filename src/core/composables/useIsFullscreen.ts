import { onScopeDispose, ref } from 'vue'

export function useIsFullscreen() {
	const isFullscreen = ref(document.fullscreenElement !== null)

	function update() {
		isFullscreen.value = document.fullscreenElement !== null
	}

	document.addEventListener('fullscreenchange', update)
	onScopeDispose(() => {
		document.removeEventListener('fullscreenchange', update)
	})

	return isFullscreen
}
