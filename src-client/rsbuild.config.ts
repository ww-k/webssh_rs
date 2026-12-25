import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

import { mockMiddlewares } from "./mock/server.mjs";

// fix ts typechecking errors
declare const process: {
    env: Record<string, string | undefined>;
};

// 配置是否启用 mock 服务时
const enableMock = process.env.WEBSSH_RS_MOCK === "true";
const enableSourceMap = process.env.WEBSSH_RS_DEBUG === "true";
const configuredServerPort = Number.parseInt(
    process.env.WEBSSH_RS_SERVER_PORT || "",
    10,
);
const serverPort =
    Number.isInteger(configuredServerPort) &&
    configuredServerPort > 0 &&
    configuredServerPort <= 65535
        ? configuredServerPort
        : 10086;
const serverOrigin = `http://127.0.0.1:${serverPort}`;
const serverWebSocketOrigin = `ws://127.0.0.1:${serverPort}`;
const configuredClientPort = Number.parseInt(
    process.env.WEBSSH_RS_CLIENT_PORT || "",
    10,
);
const clientPort =
    Number.isInteger(configuredClientPort) &&
    configuredClientPort > 0 &&
    configuredClientPort <= 65535
        ? configuredClientPort
        : 3000;

export default defineConfig({
    source: {
        define: {
            "process.env.WEBSSH_RS_MOCK": JSON.stringify(String(enableMock)),
        },
        entry: {
            index: "./src/index.tsx",
            terminal: "./src/terminal.js",
            components: "./src/components.tsx",
        },
    },
    html: {
        template: "./src/template.html",
    },
    server: {
        port: clientPort,
        strictPort: true,
        setup: ({ action, server }) => {
            if (action === "dev" && enableMock) {
                server.middlewares.use(mockMiddlewares);
            }
        },
        publicDir: [
            {
                name: "public",
            },
        ],
        proxy: {
            "/api/local/terminal": {
                target: serverWebSocketOrigin,
                ws: true,
                changeOrigin: true,
            },
            "/api/ssh": {
                target: serverWebSocketOrigin,
                ws: true,
                changeOrigin: true,
            },
            "/api": enableMock
                ? {
                      target: `http://localhost:${clientPort}`,
                      changeOrigin: true,
                      pathRewrite: { "^/api": "/mock_api" },
                  }
                : {
                      target: serverOrigin,
                      changeOrigin: true,
                  },
        },
    },
    // Worker chunks resolve relative URLs against the worker script URL, not the
    // page URL, so "./" would produce paths like /static/js/async/static/js/...).
    // The app is always served from the server root, so a root-relative prefix is safe.
    output: {
        assetPrefix: "/",
        sourceMap: enableSourceMap
            ? {
                  js: "source-map",
                  css: true,
              }
            : false,
    },
    plugins: [pluginReact()],
    resolve: {
        alias: {
            "@": "./src",
            classnames: "clsx",
        },
    },
});
