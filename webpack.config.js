// Сборка клиента: Babel, CSS, HTML, dev-server и оптимизации production.
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';
  return {
    entry: './frontend/app.js',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProduction ? 'bundle.[contenthash].js' : 'bundle.js',
      chunkFilename: isProduction ? '[name].[contenthash].js' : '[name].js',
      clean: true,
    },

    module: {
      rules: [
        {
          test: /\.js$/,
          exclude: /node_modules/,
          use: 'babel-loader',
        },
        {
          test: /\.css$/,
          use: [
            isProduction ? MiniCssExtractPlugin.loader : 'style-loader',
            'css-loader',
          ],
        },
        {
          test: /\.(png|jpe?g|gif|svg|webp|ico)$/i,
          type: 'asset/resource',
          generator: { filename: 'assets/[name].[contenthash][ext]' },
        },
        {
          test: /\.(woff2?|eot|ttf|otf)$/i,
          type: 'asset/resource',
          generator: { filename: 'assets/[name].[contenthash][ext]' },
        },
      ],
    },

    plugins: [
      new HtmlWebpackPlugin({
        template: './frontend/index.html',
        minify: isProduction
          ? {
              collapseWhitespace: true,
              removeComments: true,
              removeRedundantAttributes: true,
              useShortDoctype: true,
              removeEmptyAttributes: true,
            }
          : false,
      }),
      ...(isProduction
        ? [new MiniCssExtractPlugin({ filename: 'styles.[contenthash].css' })]
        : []),
    ],

    devServer: {
      static: {
        directory: path.resolve(__dirname, 'dist'),
      },
      port: 8080,
      open: true,
      hot: true,
      historyApiFallback: true,
      // В dev проксируем API на локальный backend.
      proxy: [
        { context: ['/messages'], target: 'http://localhost:3000' },
        { context: ['/files'], target: 'http://localhost:3000' },
        { context: ['/stream'], target: 'http://localhost:3000' },
      ],
    },

    devtool: isProduction ? 'source-map' : 'eval-source-map',

    optimization: isProduction
      ? {
          splitChunks: { chunks: 'all' },
          // Отдельный runtime — стабильные хэши для кеша.
          runtimeChunk: 'single',
        }
      : {},

    performance: {
      hints: isProduction ? 'warning' : false,
    },
  };
};
