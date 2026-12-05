'use strict'

const path = require('path')
const webpack = require('webpack')

const pkg = require('./package.json')

// Shared browser-ish fallbacks for Node built-ins used by bsv2 / @samooth.
const webFallbacks = {
	buffer: require.resolve('buffer/'),
	crypto: require.resolve('crypto-browserify'),
	stream: require.resolve('stream-browserify'),
	util: require.resolve('util/'),
	'process/browser': require.resolve('process/browser'),
}

module.exports = [
	// 1. Browser UMD bundle
	{
		entry: './src/index.js',
		target: 'web',
		output: {
			path: path.resolve(__dirname, 'dist'),
			filename: 'magicwords.bundle.js',
			library: { name: pkg.library || 'magicwords', type: 'umd2' },
			globalObject: 'globalThis',
		},
		resolve: {
			fallback: webFallbacks,
			alias: { process: 'process/browser' },
		},
		plugins: [
			new webpack.ProvidePlugin({ process: 'process/browser' }),
			new webpack.ProvidePlugin({ Buffer: ['buffer', 'Buffer'] }),
		],
		mode: 'production',
	},
	// 2. Node CommonJS (module.exports = magicwords.*; require())
	{
		entry: './src/index.js',
		target: 'node',
		output: {
			path: path.resolve(__dirname, 'dist'),
			filename: 'magicwords.cjs.js',
			library: { type: 'commonjs2' },
		},
		mode: 'production',
	},
	// 3. ESM for `import` / modern bundlers
	{
		entry: './src/esm.js',
		target: 'web',
		experiments: { outputModule: true },
		output: {
			path: path.resolve(__dirname, 'dist'),
			filename: 'magicwords.module.mjs',
			module: true,
			library: { type: 'module' },
			globalObject: 'globalThis',
		},
		resolve: {
			fallback: webFallbacks,
			alias: { process: 'process/browser' },
		},
		plugins: [
			new webpack.ProvidePlugin({ process: 'process/browser' }),
			new webpack.ProvidePlugin({ Buffer: ['buffer', 'Buffer'] }),
		],
		mode: 'production',
	},
]
