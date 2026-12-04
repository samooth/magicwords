const path = require('path')
const webpack = require('webpack')
const pkg = require('./package.json')

module.exports = [
  {
    entry: './src/index.js',
    target: 'web',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: 'magicwords.bundle.js',
      library: {
        name: 'magicwords',
        type: 'umd2'
      }
    },
    resolve: {
      fallback:{
	"buffer": require.resolve("buffer/"),
       "crypto": require.resolve("crypto-browserify"),
       "stream": require.resolve("stream-browserify"),
	 "util": require.resolve("util/"),
	'process/browser': require.resolve('process/browser')
      },
      alias: {
        process: 'process/browser'
      }
    },
    plugins: [
      new webpack.ProvidePlugin({
        process: 'process/browser',
      })
    ],
  //  devtool: 'source-map',
    mode: 'production'
  },
  {
    entry: './src/index.js',
    target: 'node',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: 'magicwords.module.js',
      library: {
        type: 'commonjs-module'
      }
    },
//    devtool: 'source-map',
    mode: 'production'
  },
  {
    entry: './src/index.js',
    target: 'node',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: 'magicwords.cjs.js',
      library: {
        type: 'commonjs2'
      }
    },
//    devtool: 'source-map',
    mode: 'production'
  }
]
