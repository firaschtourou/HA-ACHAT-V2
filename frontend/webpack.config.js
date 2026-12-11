const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const Dotenv = require("dotenv-webpack");

module.exports = {
    mode: "development",

    entry: "./src/index.jsx",

    output: {
        path: path.resolve(__dirname, "dist"),
        filename: "assets/js/[name].[contenthash].js",
        publicPath: "/",
        clean: true
    },

    devServer: {
        port: 3000,
        host: "localhost",
        historyApiFallback: true,
        hot: true,
        open: true
    },

    resolve: {
        extensions: [".js", ".jsx"]
    },

    module: {
        rules: [
            {
                test: /\.(js|jsx)$/,
                exclude: /node_modules/,
                use: "babel-loader"
            },
            {
                test: /\.css$/,
                use: ["style-loader", "css-loader"]
            },
            {
                test: /\.(png|jpe?g|gif|svg|webp)$/i,
                type: "asset/resource",
                generator: {
                    filename: "assets/images/[name].[contenthash][ext]"
                }
            }
        ]
    },

    plugins: [
    new HtmlWebpackPlugin({
        template: "./public/index.html",
        title: "HA ACHAT | Resource Management"
    }),

    new Dotenv({
        path: path.resolve(__dirname, ".env"),
        systemvars: true
    })
]
};
