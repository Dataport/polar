import type { MarkerStyle } from '../../types'

import PolygonStyle from '@masterportal/masterportalapi/src/vectorStyle/styles/polygon/stylePolygon'

import { getSVGConfig } from './getSvgConfig'

const prefix = 'data:image/svg+xml;base64,'
const encodeSVG = (svg: string) => btoa(svg)

const getImagePattern = (fill: MarkerStyle['fill']) =>
	typeof fill === 'string'
		? ''
		: `<defs>
    <pattern id="img" patternUnits="userSpaceOnUse" x="0" y="0" width="${
			fill.size || 30
		}" height="${fill.size || 30}">
      <image href="${new PolygonStyle().getPolygonFillHatch(fill).toDataURL()}" width="${
				fill.size || 30
			}" height="${fill.size || 30}"/>
    </pattern>
  </defs>`

export const makeSingleMarkerSvg = (
	{ fill, size, stroke }: MarkerStyle,
	count: number,
	displayFeatureCount: boolean
) => {
	const circlePin = getSVGConfig(count, displayFeatureCount)
	return `${prefix}${encodeSVG(`
<svg fill="none" width="${size[0]}" height="${size[1]}" viewBox="${circlePin.viewBox}" xmlns="http://www.w3.org/2000/svg">
  <title>DB6C494E-88E8-49F1-89CE-97CBEC3A5240</title>
  ${getImagePattern(fill)}
<path fill="url(#a)" ${circlePin.shadowPath} class="shadow-image"/>
  <g class="feature-pin-content">
    <path fill="${stroke}" ${circlePin.shapePath} class="feature-pin-shape"/>
    <path
      fill-rule="nonzero"
      fill="${typeof fill === 'string' ? fill : 'url(#img)'}"
      ${circlePin.contentPath}
      class="feature-flag-background"
    />
  </g>
	${circlePin.defs}
</svg>
`)}`
}

export const makeMultiMarkerSvg = (
	{ fill, clusterSize, stroke, clusterCount }: Required<MarkerStyle>,
	displayFeatureCount: boolean
) => {
	const svgConfig = getSVGConfig(clusterCount, displayFeatureCount)
	return svgConfig.pinShape === 'circle'
		? `${prefix}${encodeSVG(`
<svg width="${clusterSize[0]}" height="${clusterSize[1]}"
	viewBox="${svgConfig.viewBox}" xmlns="http://www.w3.org/2000/svg">
  <title>0A6F4952-4A5A-4E86-88E4-4B3D2EA1E3DF</title>
  ${getImagePattern(fill)}

  <g class="feature-pin-content">
    <path fill="url(#a)" ${svgConfig.stackedShadow2} class="shadow-image"/>
<path fill="${stroke}" ${svgConfig.stackedShape2} class="feature-pin-shape"/>
<path fill="url(#b)" ${svgConfig.stackedShadow1} class="shadow-image"/>
<path fill="${stroke}" ${svgConfig.stackedShape1} class="feature-pin-shape"/>
<path fill="url(#c)" ${svgConfig.shadowPath} class="shadow-image"/>
<path fill="${stroke}" ${svgConfig.shapePath} class="feature-pin-shape"/>
<path fill="${typeof fill === 'string' ? fill : 'url(#img)'}" ${svgConfig.contentPath} class="feature-flag-background"/>
  </g>
	${svgConfig.defs}
</svg>
`)}`
		: `${prefix}${encodeSVG(`
<svg width="${clusterSize[0]}" height="${clusterSize[1]}"
	viewBox="${svgConfig.viewBox}" xmlns="http://www.w3.org/2000/svg">
  <title>0A6F4952-4A5A-4E86-88E4-4B3D2EA1E3DF</title>
  ${getImagePattern(fill)}
 <path fill="url(#a)" ${svgConfig.stackedShadow2} class="shadow-image"/>
  <g class="feature-pin-five-digits">
    <path fill="${stroke}" ${svgConfig.stackedShape2} class="feature-pin-content"/>
    <path fill="${stroke}" ${svgConfig.stackedTip2} class="feature-pin-tip"/>
  </g>
  <path fill="url(#b)" ${svgConfig.stackedShadow1} class="shadow-image"/>
  <g class="feature-pin-five-digits">
    <path fill="${stroke}" ${svgConfig.stackedShape1} class="feature-pin-content"/>
    <path fill="${stroke}" ${svgConfig.stackedTip1} class="feature-pin-tip"/>
  </g>
  <path fill="url(#c)" ${svgConfig.shadowPath} class="shadow-image"/>
  <g class="feature-pin-five-digits">
    <g class="feature-pin-content">
      <path fill="${stroke}" ${svgConfig.shapePath}/>
      <path fill="${typeof fill === 'string' ? fill : 'url(#img)'}" ${svgConfig.contentPath} class="feature-flag-label"/>
    </g>
    <path fill="${stroke}" ${svgConfig.tipPath} class="feature-pin-tip"/>
  </g>
  ${svgConfig.defs}
</svg>
`)}`
}
