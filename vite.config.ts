import vue from '@vitejs/plugin-vue'
import { globSync, readdirSync } from 'node:fs'
import { basename, join, relative, resolve, sep } from 'node:path'
import dts from 'unplugin-dts/vite'
import { defineConfig } from 'vite'
import checker from 'vite-plugin-checker'
import commonJs from 'vite-plugin-commonjs'
import kernExtraIcons from 'vite-plugin-kern-extra-icons'
import vueDevTools from 'vite-plugin-vue-devtools'

import enrichedConsole from './vitePlugins/enrichedConsole.js'

/**
 * Collects public subpath entries (`lib` and `components`) for subpath exports
 * (e.g. `@polar/polar/lib/invisibleStyle`, `@polar/polar/components/PolarCard`).
 *
 * A directory with an `index.ts` is exposed only via its folder path;
 * otherwise each file matching `extensions` is exposed and subdirectories are traversed.
 */
function collectSubpathEntries(subDir: string, extensions = ['.ts']) {
	const baseDir = resolve(import.meta.dirname, 'src')
	const entries: Record<string, string> = {}

	const toKey = (absPath: string) =>
		relative(baseDir, absPath).split(sep).join('/')
	const stripExtension = (key: string) => {
		const ext = extensions.find((candidate) => key.endsWith(candidate))
		return ext ? key.slice(0, -ext.length) : key
	}
	const isEntryFile = (name: string) =>
		!name.endsWith('.spec.ts') &&
		!name.endsWith('.d.ts') &&
		extensions.some((ext) => name.endsWith(ext))
	const addEntry = (key: string, file: string) => {
		if (entries[key]) {
			console.warn(
				`[vite.config] Duplicate entry key "${key}"; ignoring "${file}".`
			)
			return
		}
		entries[key] = file
	}
	const walk = (currentDir: string) => {
		const items = readdirSync(currentDir, { withFileTypes: true })
		if (items.some((item) => item.isFile() && item.name === 'index.ts')) {
			addEntry(toKey(currentDir), join(currentDir, 'index.ts'))
			return
		}
		for (const item of items) {
			const full = join(currentDir, item.name)
			if (item.isDirectory()) {
				walk(full)
			} else if (item.isFile() && isEntryFile(item.name)) {
				addEntry(stripExtension(toKey(full)), full)
			}
		}
	}

	walk(join(baseDir, subDir))

	return entries
}

const subpathEntries = {
	...collectSubpathEntries('lib'),
	...collectSubpathEntries('components', ['.vue']),
}

/**
 * Removes `@docHidden` TSDoc tags from emitted declaration files.
 */
function stripDocHidden(content: string) {
	if (!content.includes('@docHidden')) {
		return content
	}
	const result: string[] = []
	for (const line of content.split('\n')) {
		// Standalone comment (`/** @docHidden */`): drop the whole comment
		if (/^\s*\/\*\*\s*@docHidden\s*\*\/\s*$/.test(line)) {
			continue
		}
		// Tag within a block: drop the tag line and the preceding blank line
		if (/^\s*\*\s*@docHidden\s*$/.test(line)) {
			if (result.length && /^\s*\*\s*$/.test(result[result.length - 1])) {
				result.pop()
			}
			continue
		}
		result.push(line)
	}
	return result.join('\n')
}

export default defineConfig(({ mode }) => ({
	plugins: [
		// @ts-expect-error | commonJs dts is broken
		commonJs(),
		vue({
			// Removes the need for '.ce.vue' file extension.
			features: {
				customElement: /[\\/]src[\\/].*\.vue$/,
			},
			template: {
				compilerOptions: {
					isCustomElement: (tag) => tag.includes('-'),
				},
			},
		}),
		vueDevTools(),
		// Types are only shipped with the regular build; the standalone build reuses them.
		...(mode === 'standalone'
			? [
					{
						// The CSS is identical to the regular build's `polar.css`.
						name: 'polar:skip-standalone-css',
						enforce: 'post' as const,
						generateBundle(_: unknown, bundle: Record<string, unknown>) {
							Object.keys(bundle)
								.filter((fileName) => fileName.endsWith('.css'))
								.forEach((fileName) => {
									// eslint-disable-next-line @typescript-eslint/no-dynamic-delete
									delete bundle[fileName]
								})
						},
					},
				]
			: [
					dts({
						// Unbundled, so entries reference shared types instead of copying them.
						insertTypesEntry: true,
						processor: 'vue',
						tsconfigPath: './src/tsconfig.json',
						exclude: ['src/**/*.spec.ts', 'src/test/**'],
						compilerOptions: { stripInternal: true },
						beforeWriteFile: (_, content) => ({
							content: stripDocHidden(content),
						}),
					}),
				]),
		...(mode === 'development'
			? [
					checker({
						vueTsc: true,
						eslint: {
							lintCommand: 'eslint .',
							useFlatConfig: true,
							watchPath: [
								'./src',
								'./snowbox',
								'./scripts',
								'./vite.config.ts',
							],
						},
					}),
				]
			: []),
		kernExtraIcons({
			cssLayer: 'kern-ux-icons',
		}),
		enrichedConsole(),
	],
	define: {
		/* eslint-disable @typescript-eslint/naming-convention */
		// Strips in-source test blocks from shipped bundle.
		'import.meta.vitest': 'undefined',
		'process.env.NODE_ENV': JSON.stringify('production'),
		/* eslint-enable @typescript-eslint/naming-convention */
	},
	build: {
		lib: {
			name: '@polar/polar',
			formats: ['es'],
			entry: {
				client: 'src/client.ts',
				polar: 'src/core/index.ts',
				store: 'src/core/stores/index.ts',
				...Object.fromEntries(
					globSync('src/plugins/*/').flatMap((path) => [
						[`plugin-${basename(path)}`, [path, 'index.ts'].join(sep)],
						[`plugin-${basename(path)}-store`, [path, 'store.ts'].join(sep)],
					])
				),
				...subpathEntries,
			},
		},
		sourcemap: true,
		target: 'esnext',
		// The standalone build bundles all dependencies so that it can be used without a bundler.
		...(mode === 'standalone'
			? { outDir: 'dist/standalone' }
			: {
					rolldownOptions: {
						external: ['vue', 'pinia', 'ol', /^ol\//, 'i18next', 'i18next-vue'],
					},
				}),
	},
	server: {
		port: 1234,
	},
	optimizeDeps: {
		entries: ['!vue2'],
		exclude: ['geojson'],
	},
	resolve: {
		alias: {
			/* eslint-disable @typescript-eslint/naming-convention */
			...(mode === 'development'
				? {
						// The order matters! Most specific paths need to be on the top.
						...Object.fromEntries(
							globSync('src/plugins/*/').flatMap((path) => [
								[
									`@polar/polar/plugins/${basename(path)}/store`,
									resolve(path, 'store.ts'),
								],
								[
									`@polar/polar/plugins/${basename(path)}`,
									resolve(path, 'index.ts'),
								],
							])
						),
						// Subpath keys are never a prefix of one another, so their order is irrelevant.
						...Object.fromEntries(
							Object.entries(subpathEntries).map(([key, file]) => [
								`@polar/polar/${key}`,
								file,
							])
						),
						'@polar/polar/client': resolve(
							import.meta.dirname,
							'src',
							'client.ts'
						),
						'@polar/polar/store': resolve(
							import.meta.dirname,
							'src',
							'core',
							'stores',
							'index.ts'
						),
						'@polar/polar/polar.css': resolve(
							import.meta.dirname,
							'src',
							'core',
							'.polar-dev.css'
						),
						'@polar/polar': resolve(
							import.meta.dirname,
							'src',
							'core',
							'index.ts'
						),
					}
				: {}),
			'@': resolve(import.meta.dirname, 'src'),
			/* eslint-enable @typescript-eslint/naming-convention */
		},
	},
	test: {
		environment: 'jsdom',
		include: ['src/**/*.spec.ts'],
		includeSource: ['src/**/*.ts'],
		coverage: {
			all: true,
			include: ['src/**/*.{ts,vue}'],
			exclude: ['**/*.d.ts', 'src/test/**'],
		},
	},
}))
