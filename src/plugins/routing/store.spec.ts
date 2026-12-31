import type Draw from 'ol/interaction/Draw'

import { Feature } from 'ol'
import { Point } from 'ol/geom'
import { DrawEvent } from 'ol/interaction/Draw'
import { createPinia, setActivePinia } from 'pinia'
import { expect, test, vi } from 'vitest'

import { useCoreStore } from '@/core/stores'

import { useRoutingStore } from './store'

vi.mock('@/core/stores', () => ({ useCoreStore: vi.fn() }))

function setup() {
	setActivePinia(createPinia())
	let active: Draw | undefined
	let teardown: (() => void) | undefined
	const reverseGeocode = vi.fn()
	vi.mocked(useCoreStore).mockReturnValue({
		getPluginStore: () => ({ reverseGeocode }),
		shadowRoot: new EventTarget(),
		map: {
			addLayer: vi.fn(),
			removeLayer: vi.fn(),
			addInteraction: (draw: Draw) => {
				active = draw
			},
			removeInteraction: () => {
				active = undefined
			},
		},
		maskInteraction(
			_plugin: string,
			_type: string,
			start: () => void,
			stop: () => void
		) {
			teardown?.()
			teardown = stop
			start()
		},
		unmaskInteraction() {
			teardown?.()
			teardown = undefined
		},
	} as unknown as ReturnType<typeof useCoreStore>)
	const store = useRoutingStore()
	store.setupPlugin()
	// Leave a waypoint empty so drawing never starts a route request.
	store.setRoute(1)
	function draw(coordinate: number[]) {
		const response = Promise.withResolvers<{ title: string } | null>()
		reverseGeocode.mockReturnValueOnce(response.promise)
		if (!active) {
			throw new Error('No active draw interaction')
		}
		active.dispatchEvent(
			new DrawEvent('drawend', new Feature(new Point(coordinate)))
		)
		return async (title: string | null) => {
			response.resolve(title ? { title } : null)
			await response.promise
			await Promise.resolve()
		}
	}
	store.currentlyFocusedInput = 0
	if (!active) {
		throw new Error('Focusing an input should install Draw')
	}
	return {
		store,
		draw,
		interaction: active,
		reverseGeocode,
		replaceMask: () => teardown?.(),
	}
}

test('a late address leaves the next input ready to draw', async () => {
	const { store, draw } = setup()
	const first = draw([1, 2])
	store.currentlyFocusedInput = 1
	await first('Start')
	expect(store.currentlyFocusedInput).toBe(1)
	const second = draw([3, 4])
	expect(store.route[1]).toEqual([3, 4])
	await second(null)
	expect(store.routeInput.slice(0, 2)).toEqual(['Start', '3, 4'])
})

test('an older lookup cannot replace a newer waypoint', async () => {
	const { store, draw } = setup()
	const first = draw([1, 2])
	store.currentlyFocusedInput = 0
	const second = draw([3, 4])
	await second('New')
	await first('Old')
	expect(store.routeInput[0]).toBe('New')
})

test('reset discards pending addresses', async () => {
	const { store, draw } = setup()
	const finish = draw([1, 2])
	store.reset()
	await finish('Old')
	expect(store.routeInput).toEqual([null, null])
})

test('clearing the input while resolving preserves the edit', async () => {
	const { store, draw } = setup()
	const finish = draw([1, 2])
	store.routeInput[0] = ''
	await finish('Old')
	expect(store.routeInput[0]).toBe('')
})

test('an address follows its waypoint when another stop is inserted', async () => {
	const { store, draw } = setup()
	const finish = draw([1, 2])
	store.setRoute(0)
	await finish('Start')
	expect(store.routeInput.slice(0, 2)).toEqual(['', 'Start'])
})

test('a failed lookup keeps coordinates and leaves a refocused input active', async () => {
	const { store, draw } = setup()
	const finish = draw([1, 2])
	expect(store.currentlyFocusedInput).toBe(-1)
	store.currentlyFocusedInput = 0
	await finish(null)
	expect(store.routeInput[0]).toBe('1, 2')
	expect(store.currentlyFocusedInput).toBe(0)
})

test('a detached draw cannot write to the last input after focus is lost', () => {
	const { store, interaction, reverseGeocode } = setup()
	store.currentlyFocusedInput = -1
	interaction.dispatchEvent(
		new DrawEvent('drawend', new Feature(new Point([5, 6])))
	)
	expect(reverseGeocode).not.toHaveBeenCalled()
	expect(store.route).toEqual([[], [], []])
})

test('a previous plugin instance cannot consume a new focus', async () => {
	const { store, interaction, draw } = setup()
	const finish = draw([1, 2])
	store.teardownPlugin()
	store.setupPlugin()
	store.currentlyFocusedInput = 1
	interaction.dispatchEvent(
		new DrawEvent('drawend', new Feature(new Point([5, 6])))
	)
	await finish('Old')
	expect(store.routeInput).toEqual([null, null])
	expect(store.currentlyFocusedInput).toBe(1)
})

test('removing a duplicate waypoint discards only its own response', async () => {
	const { store, draw } = setup()
	const removed = draw([1, 2])
	store.currentlyFocusedInput = 1
	const kept = draw([1, 2])
	store.setRoute(0, true)
	await removed('Removed')
	expect(store.routeInput[0]).toBe('1, 2')
	await kept('Kept')
	expect(store.routeInput[0]).toBe('Kept')
})

test('a different interaction can take over while an address is pending', async () => {
	const { store, draw, interaction, replaceMask, reverseGeocode } = setup()
	const finish = draw([1, 2])
	store.currentlyFocusedInput = 1
	replaceMask()
	interaction.dispatchEvent(
		new DrawEvent('drawend', new Feature(new Point([5, 6])))
	)
	await finish('Start')
	expect(reverseGeocode).toHaveBeenCalledOnce()
	expect(store.route[1]).toEqual([])
})
