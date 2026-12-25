import { expect, rs, test } from "@rstest/core";

import type { ITab } from "@/store";

rs.mock("@/i18n", () => ({
    default: { t: (key: string) => key },
    __esModule: true,
}));

// The store reads matchMedia/localStorage while initialising, so a browser-like
// global has to exist before the module is evaluated.
Object.defineProperty(globalThis, "window", {
    writable: true,
    value: {
        matchMedia: (query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => undefined,
            removeListener: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            dispatchEvent: () => false,
        }),
        localStorage: {
            getItem: () => null,
            setItem: () => undefined,
            removeItem: () => undefined,
        },
    },
});

const { default: useAppStore } = await import("@/store");

function leafLabels(node: ITab | undefined): string[] {
    if (!node) return [];
    if (!node.child1 && !node.child2) return [node.label];
    return [...leafLabels(node.child1), ...leafLabels(node.child2)];
}

function getState() {
    return useAppStore.getState();
}

test("[store] openViewBeside splits the pane the command was issued from", () => {
    const key = getState().addTab();
    useAppStore.setState({
        tabs: getState().tabs.filter((tab) => tab.key === key),
    });
    getState().renameTab(key, "ssh host-a");

    getState().openViewBeside(
        key,
        { type: "sftp", targetId: 7, cwd: "/home/test" },
        "right",
    );
    let root = getState().tabs[0];
    expect(root.key).toBe(key);
    expect(root.direction).toBe("horizontal");
    expect(root.ratio).toBe(50);
    expect(leafLabels(root)).toEqual(["ssh host-a", "sftp host-a"]);
    expect(root.child1?.key).not.toBe(key);
    expect(root.child1?.path).toBe("/");
    expect(root.child2?.path).toBe("/filesview/7");
    expect(root.child2?.state).toEqual({ cwd: "sftp:7:/home/test" });
    expect(root.activeChildKey).toBe(root.child2?.key);
    expect(getState().activeTabKey).toBe(key);

    getState().openViewBeside(
        root.child1?.key ?? "",
        { type: "sftp", targetId: 7, cwd: "/home/test" },
        "left",
    );
    root = getState().tabs[0];
    // "left" nested inside the left pane: [sftp[new], ssh], sftp
    expect(leafLabels(root)).toEqual([
        "sftp host-a",
        "ssh host-a",
        "sftp host-a",
    ]);
    expect(root.child1?.direction).toBe("horizontal");
    expect(root.activeChildKey).toBe(root.child1?.child1?.key);

    getState().openViewBeside(
        root.child2?.key ?? "",
        { type: "terminal", targetId: 7, cwd: "/home/test" },
        "top",
    );
    root = getState().tabs[0];
    const right = root.child2;
    expect(root.direction).toBe("horizontal");
    expect(right?.direction).toBe("vertical");
    expect(leafLabels(root)).toEqual([
        "sftp host-a",
        "ssh host-a",
        "sftp host-a",
        "sftp host-a",
    ]);
    const above = right?.child1;
    const below = right?.child2;
    expect(above?.path).toBe("/terminal/7");
    expect(above?.state).toEqual({ initialCwd: "/home/test" });
    expect(below?.path).toBe("/filesview/7");
    // Only the root tracks the active pane; it resolves through nested splits.
    expect(root.activeChildKey).toBe(above?.key);
    expect(right?.activeChildKey).toBeUndefined();
});

test("[store] openViewBeside is a no-op for an unknown leaf", () => {
    const before = getState().tabs;
    getState().openViewBeside(
        "missing",
        { type: "sftp", targetId: 7, cwd: "/home/test" },
        "right",
    );
    expect(getState().tabs).toBe(before);
});

test("[store] setActiveChildKey is a no-op when the pane is already active", () => {
    const key = getState().addTab();
    useAppStore.setState({
        tabs: getState().tabs.filter((tab) => tab.key === key),
    });
    getState().openViewBeside(key, { type: "blank" }, "right");
    const root = getState().tabs[0];
    getState().setActiveTabKey(root.key);
    const before = getState();
    const activeChildKey = root.activeChildKey as string;

    getState().setActiveChildKey(activeChildKey);

    expect(getState().tabs).toBe(before.tabs);
    expect(getState().activeTabKey).toBe(root.key);

    const other =
        root.child1?.key === activeChildKey ? root.child2 : root.child1;
    getState().setActiveChildKey(other?.key as string);
    expect(getState().tabs).not.toBe(before.tabs);
    expect(getState().tabs[0].activeChildKey).toBe(other?.key);
});
