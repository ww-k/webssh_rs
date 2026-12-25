// Serves the production client build with the mock API for local
// performance checks. Usage: node scripts/preview-mock.mjs [port]

import { mockMiddlewares } from "../mock/server.mjs";

import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.argv[2] || process.env.PORT || 3200);
const dist = join(fileURLToPath(import.meta.url), "..", "..", "dist");
const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
};

function handleStatic(request, response) {
    const url = new URL(request.url, "http://localhost");
    let file = normalize(join(dist, url.pathname));
    if (!file.startsWith(dist)) {
        response.writeHead(403);
        response.end();
        return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
        file = join(dist, "index.html");
    }
    response.writeHead(200, {
        "content-type": types[extname(file)] ?? "application/octet-stream",
    });
    createReadStream(file).pipe(response);
}

createServer((request, response) => {
    if (request.url.startsWith("/api/")) {
        request.url = request.url.replace(/^\/api/, "/mock_api");
        mockMiddlewares(request, response, () => {
            response.writeHead(404);
            response.end();
        });
        return;
    }
    handleStatic(request, response);
}).listen(port, () => {
    console.log(`preview-mock listening on http://localhost:${port}`);
});
