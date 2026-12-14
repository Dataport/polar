import type {
	MapConfiguration,
	MasterportalApiServiceRegister,
	PluginContainer,
	PolarMapInstance,
} from '@/core'
import type { Menu } from '@/plugins/iconMenu'

import { fetchServiceRegister } from '@/core'
import {
	addPlugins as coreAddPlugins,
	createMap as coreCreateMap,
} from '@/core'
import AddressSearch from '@/plugins/addressSearch'
import Attributions from '@/plugins/attributions'
import Export from '@/plugins/export'
import Filter from '@/plugins/filter'
import Fullscreen from '@/plugins/fullscreen'
import GeoLocation from '@/plugins/geoLocation'
import Gfi from '@/plugins/gfi'
import IconMenu from '@/plugins/iconMenu'
import InitialView from '@/plugins/initialView'
import LayerChooser from '@/plugins/layerChooser'
import LoadingIndicator from '@/plugins/loadingIndicator'
import Pins from '@/plugins/pins'
import PointerPosition from '@/plugins/pointerPosition'
import ReverseGeocoder from '@/plugins/reverseGeocoder'
import Routing from '@/plugins/routing'
import Scale from '@/plugins/scale'
import Toast from '@/plugins/toast'
import Zoom from '@/plugins/zoom'

function addPlugins(map: PolarMapInstance, enabledPlugins: string[]) {
	const iconMenu = IconMenu({
		displayComponent: true,
		layoutTag: 'TOP_RIGHT',
		menus: [
			[
				enabledPlugins.includes('initialView') && {
					plugin: InitialView({ renderType: 'iconMenu' }),
				},
				enabledPlugins.includes('fullscreen') && {
					plugin: Fullscreen({ renderType: 'iconMenu' }),
				},
				{
					plugin: LayerChooser(),
					icon: 'kern-icon-fill--layers',
				},
				enabledPlugins.includes('filter') && {
					plugin: Filter({ layers: {} }),
				},
				enabledPlugins.includes('gfi') && {
					plugin: Gfi({
						renderType: 'iconMenu',
						layers: {},
					}),
				},
				enabledPlugins.includes('geoLocation') && {
					plugin: GeoLocation({ renderType: 'iconMenu' }),
				},
				enabledPlugins.includes('routing') && {
					plugin: Routing({ type: 'ors', url: '' }),
				},
				enabledPlugins.includes('zoom') && {
					plugin: Zoom({ renderType: 'iconMenu' }),
				},
			].filter((x) => x) as Menu[],
		],
	})

	coreAddPlugins(
		map,
		[
			iconMenu,
			enabledPlugins.includes('addressSearch') &&
				AddressSearch({
					displayComponent: true,
					layoutTag: 'TOP_LEFT',
					searchMethods: [],
				}),
			enabledPlugins.includes('export') &&
				Export({
					displayComponent: true,
					layoutTag: 'MIDDLE_LEFT',
				}),
			enabledPlugins.includes('pins') && Pins({}),
			LoadingIndicator({
				displayComponent: true,
				layoutTag: 'MIDDLE_MIDDLE',
			}),
			enabledPlugins.includes('pointerPosition') &&
				PointerPosition({
					displayComponent: true,
					layoutTag: 'BOTTOM_LEFT',
				}),
			enabledPlugins.includes('reverseGeocoder') &&
				ReverseGeocoder({ url: '', type: 'wps' }),
			enabledPlugins.includes('attributions') &&
				Attributions({
					displayComponent: true,
					layoutTag: 'BOTTOM_RIGHT',
					listenToChanges: [
						{ key: 'activeBackgroundId', plugin: 'layerChooser' },
						{ key: 'visibleMaskIds', plugin: 'layerChooser' },
						{ key: 'zoom' },
					],
				}),
			enabledPlugins.includes('scale') &&
				Scale({
					displayComponent: true,
					layoutTag: 'BOTTOM_RIGHT',
				}),
			Toast({
				displayComponent: true,
				layoutTag: 'BOTTOM_MIDDLE',
			}),
		].filter((x) => x) as PluginContainer[]
	)
}

/**
 * Creates a map element that has the plugins mentioned in {@link mapConfiguration}. This is a simplified version of the map
 * creation that goes with commonly used and expected defaults. For more flexibility, you can use
 * {@link coreCreateMap | createMap} and {@link coreAddPlugins | addPlugins} directly.
 *
 * @param containerId - ID of the container the map will render itself in.
 * @param mapConfiguration - Configuration options. Only plugins that have a configuration will be created.
 *                           To enable a plugin with default configuration, add its key with an empty object.
 *                           The plugins with the ids 'fullscreen', 'geoLocation', 'gfi', 'filter', 'initialView', 'routing', 'zoom' and
 *                           'layerChooser' are added to the IconMenu. The IconMenu, Toast, LayerChooser and LoadingIndicator are enabled by default.
 * @param serviceRegister - Service register given as an array, or a URL to fetch this from.
 * @param modifyServiceRegister - Optionally modify the serviceRegister. This may be useful if a pre-existing register is used.
 *
 * @example
 * The container may look like the following with `polarstern` being the {@link containerId}.
 * Note that the container has to have its size defined.
 *
 * ```html
 * <div
 * 	style="
 * 		width: 680px;
 * 		height: 420px;
 * 		position: relative;
 * 	"
 * 	id="polarstern"
 * >
 * 	<!-- Optional, may use if your page does not have its own <noscript> information -->
 * 	<noscript>Please use a browser with active JavaScript to use the map client.</noscript>
 * </div>
 * ```
 *
 * @remarks
 * For information regarding teardown in e.g. SPAs, see the {@link coreCreateMap | teardown section in `createMap`}.
 */
export async function createMap(
	containerId: string,
	serviceRegister: MasterportalApiServiceRegister | string,
	mapConfiguration: MapConfiguration,
	modifyServiceRegister: (
		register: MasterportalApiServiceRegister
	) => MasterportalApiServiceRegister = (x) => x
): Promise<PolarMapInstance> {
	let register = serviceRegister
	if (typeof serviceRegister === 'string') {
		register = await fetchServiceRegister(serviceRegister)
	}
	register = modifyServiceRegister(register as MasterportalApiServiceRegister)

	const map: PolarMapInstance = await coreCreateMap(
		containerId,
		mapConfiguration,
		register
	)
	addPlugins(map, Object.keys(mapConfiguration))

	return map
}

export default { createMap }
