// Dev-only probe: drives the app in a headless Chrome via CDP and reports
// where the mousedown handler spends its time.
//
//   node scripts/perf-probe.mjs [port]
//
// The port must serve a build where `window.__websshStore` is exposed
// (development or mock builds).
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME =
    process.env.PROBE_CHROME ??
    "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = Number(process.env.PROBE_PORT || process.argv[2] || 3100);
const CDP_PORT = 9333;
const URL_BASE = `http://localhost:${PORT}`;

const profileDir = mkdtempSync(join(tmpdir(), "webssh-probe-"));
const chrome = spawn(
    CHROME,
    [
        "--headless=new",
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${profileDir}`,
        "--window-size=1600,1000",
        "--no-first-run",
        "--no-default-browser-check",
        "about:blank",
    ],
    { stdio: "ignore" },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
    let targets = [];
    for (let i = 0; i < 50; i += 1) {
        try {
            targets = await (
                await fetch(`http://127.0.0.1:${CDP_PORT}/json`)
            ).json();
            break;
        } catch {
            await sleep(200);
        }
    }
    const page = targets.find((t) => t.type === "page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pending = new Map();
    ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.id && pending.has(msg.id)) {
            pending.get(msg.id)(msg);
            pending.delete(msg.id);
        }
    };
    const send = (method, params = {}) =>
        new Promise((resolve, reject) => {
            const msgId = ++id;
            pending.set(msgId, (m) =>
                m.error
                    ? reject(new Error(JSON.stringify(m.error)))
                    : resolve(m.result),
            );
            ws.send(JSON.stringify({ id: msgId, method, params }));
        });
    const evaluate = async (expression) => {
        const r = await send("Runtime.evaluate", {
            expression,
            awaitPromise: true,
            returnByValue: true,
        });
        if (r.exceptionDetails)
            throw new Error(JSON.stringify(r.exceptionDetails));
        return r.result.value;
    };
    return { send, evaluate };
}

async function measureClick(send, evaluate, index) {
    const point = await evaluate(`(() => {
        const pane = document.querySelectorAll(".WebSSH-Home-ChildPane")[${index}];
        if (!pane) return null;
        const r = pane.getBoundingClientRect();
        return { x: Math.round(r.left + 8), y: Math.round(r.top + 8) };
    })()`);
    if (!point) return null;
    await evaluate(`window.__ents.length = 0;`);
    await send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: point.x,
        y: point.y,
    });
    await sleep(200);
    await evaluate(`window.__ents.length = 0;`);
    await send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: point.x,
        y: point.y,
        button: "left",
        clickCount: 1,
    });
    await sleep(300);
    await send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: point.x,
        y: point.y,
        button: "left",
        clickCount: 1,
    });
    await sleep(900);
    return evaluate(`(() => {
        const pick = (name) => window.__ents
            .filter((e) => e.name === name)
            .map((e) => e.proc);
        return {
            mousedown: pick("mousedown"),
            click: pick("click"),
        };
    })()`);
}

async function main() {
    const { send, evaluate } = await connect();
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
        width: 1600,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
    });
    await send("Page.navigate", { url: `${URL_BASE}/` });
    await sleep(5000);

    await evaluate(`(() => {
        window.__ents = [];
        new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
                window.__ents.push({ name: e.name, proc: Math.round(e.processingEnd - e.processingStart) });
            }
        }).observe({ type: "event", buffered: false, durationThreshold: 16 });
    })()`);

    // Build a 2x2 grid of target lists.
    await evaluate(
        `window.__websshStore.setState(${JSON.stringify({
            tabs: [
                {
                    key: "mock-tab",
                    label: "Grid",
                    direction: "horizontal",
                    ratio: 50,
                    activeChildKey: "L0",
                    child1: {
                        key: "V0",
                        direction: "vertical",
                        ratio: 50,
                        child1: {
                            key: "L0",
                            viewKey: "L0",
                            direction: "horizontal",
                            ratio: 100,
                            label: "Targets",
                            path: "/",
                        },
                        child2: {
                            key: "L1",
                            viewKey: "L1",
                            direction: "horizontal",
                            ratio: 100,
                            label: "Targets",
                            path: "/",
                        },
                    },
                    child2: {
                        key: "V1",
                        direction: "vertical",
                        ratio: 40,
                        child1: {
                            key: "L2",
                            viewKey: "L2",
                            direction: "horizontal",
                            ratio: 100,
                            label: "Targets",
                            path: "/",
                        },
                        child2: {
                            key: "L3",
                            viewKey: "L3",
                            direction: "horizontal",
                            ratio: 100,
                            label: "Targets",
                            path: "/",
                        },
                    },
                },
            ],
            activeTabKey: "mock-tab",
        })})`,
    );
    await sleep(4000);
    console.log(
        "layout",
        await evaluate(
            `JSON.stringify({ panes: document.querySelectorAll(".WebSSH-Home-ChildPane").length, rows: document.querySelectorAll(".WebSSH-DataTable tbody tr").length })`,
        ),
    );

    for (const index of [1, 2, 3, 0, 1]) {
        const result = await measureClick(send, evaluate, index);
        console.log(`click pane ${index}`, JSON.stringify(result));
    }

    // Close split view via the header button, then measure.
    // Measure the header "close split view" button with real pointer events.
    const closeButton = await evaluate(`(() => {
        const button = document.querySelector(".WebSSH-Home-SplitActions button[aria-label]");
        const all = document.querySelectorAll(".WebSSH-Home-SplitActions button");
        const target = all[all.length - 1];
        if (!target) return null;
        const r = target.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`);
    if (closeButton) {
        for (let round = 0; round < 3; round += 1) {
            await evaluate(`window.__ents.length = 0;`);
            await send("Input.dispatchMouseEvent", {
                type: "mouseMoved",
                x: closeButton.x,
                y: closeButton.y,
            });
            await sleep(400);
            await evaluate(`window.__ents.length = 0;`);
            await send("Input.dispatchMouseEvent", {
                type: "mousePressed",
                x: closeButton.x,
                y: closeButton.y,
                button: "left",
                clickCount: 1,
            });
            await send("Input.dispatchMouseEvent", {
                type: "mouseReleased",
                x: closeButton.x,
                y: closeButton.y,
                button: "left",
                clickCount: 1,
            });
            await sleep(900);
            const result = await evaluate(`(() => {
                const pick = (name) => window.__ents.filter((e) => e.name === name).map((e) => e.proc);
                return { mousedown: pick("mousedown"), click: pick("click"), panes: document.querySelectorAll(".WebSSH-Home-ChildPane").length };
            })()`);
            console.log(`close button #${round}`, JSON.stringify(result));
        }
    }
    for (let round = 0; round < 4; round += 1) {
        await evaluate(`window.__ents.length = 0;`);
        const closeMs = await evaluate(`(async () => {
            const s = window.__websshStore.getState();
            const t0 = performance.now();
            s.closeSplitView();
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            return Math.round(performance.now() - t0);
        })()`);
        console.log(
            `closeSplitView #${round} toNextFrames ms`,
            closeMs,
            await evaluate(
                `JSON.stringify({ panes: document.querySelectorAll(".WebSSH-Home-ChildPane").length })`,
            ),
        );
    }

    chrome.kill();
    process.exit(0);
}

main().catch((e) => {
    console.error(e);
    chrome.kill();
    process.exit(1);
});
