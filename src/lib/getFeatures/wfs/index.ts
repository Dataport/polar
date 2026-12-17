import type { KeyValueSetArray, WfsParameters } from '../types'

import { errorCheck } from '../errorCheck'
import { buildWfsFilter } from './buildWfsFilter'
import { match } from './match'
import { parseWfsResponse } from './parse'

export { parseWfsResponse }

/** AbortSignal may be null in order to use it outside typical search scenarios. */
export async function getWfsFeatures(
	signal: AbortSignal | null,
	url: string,
	inputValue: string,
	parameters: WfsParameters
) {
	const { fieldName, patterns, patternKeys } = parameters
	if (!fieldName && (!patterns || !patternKeys)) {
		throw new Error(
			'Incomplete WFS search configuration. Either "fieldName" or "patterns" & "patternKeys" are required.'
		)
	}
	if (fieldName && patterns) {
		console.error(
			'Using both "fieldName" and "patterns" for WFS search. These are mutually exclusive. "patterns" will be ignored.'
		)
	}
	// arrays of sets of key-value-pairs
	const inputs: KeyValueSetArray = fieldName
		? [[[fieldName, inputValue]]]
		: match(patterns, patternKeys, inputValue)

	const body = buildWfsFilter(inputs, parameters)

	const response = await fetch(encodeURI(url), { signal, method: 'POST', body })
	errorCheck(response)
	return parseWfsResponse(
		response,
		fieldName || patterns,
		!fieldName,
		parameters.epsg
	)
}
