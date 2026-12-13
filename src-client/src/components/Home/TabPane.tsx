import { memo, useRef } from "react";

import useAppStore, { type ITab } from "@/store";

import ResizeLine from "../ResizeLine";
import ChildPane from "./ChildPane";

interface TabPaneProps {
    active: boolean;
    tab: ITab;
    className?: string;
}

interface PaneRect {
    left: string;
    top: string;
    width: string;
    height: string;
}

interface LeafLayout {
    tab: ITab;
    rect: PaneRect;
}

function ratioVar(key: string) {
    return `--split-ratio-${key}`;
}

function collectRatioVars(node: ITab, vars: Record<string, string>) {
    if (!node.child1 && !node.child2) return;
    const ratio = Math.max(15, Math.min(85, node.ratio ?? 50)) / 100;
    vars[ratioVar(node.key)] = String(ratio);
    if (node.child1) collectRatioVars(node.child1, vars);
    if (node.child2) collectRatioVars(node.child2, vars);
}

function getLeafLayouts(node: ITab, rect: PaneRect, layouts: LeafLayout[]) {
    if (!node.child1 && !node.child2) {
        layouts.push({ tab: node, rect });
        return;
    }

    const first = node.child1;
    const second = node.child2;
    if (!first && second) {
        getLeafLayouts(second, rect, layouts);
        return;
    }
    if (first && !second) {
        getLeafLayouts(first, rect, layouts);
        return;
    }
    if (!first || !second) return;

    const ratio = `var(${ratioVar(node.key)}, 0.5)`;
    const horizontal = node.direction === "horizontal";
    const firstSize = `calc(${rect.width} * ${ratio})`;
    const secondSize = `calc(${rect.width} * (1 - ${ratio}))`;
    const secondOffset = `calc(${rect.left} + ${firstSize})`;

    if (horizontal) {
        getLeafLayouts(first, { ...rect, width: firstSize }, layouts);
        getLeafLayouts(
            second,
            { ...rect, left: secondOffset, width: secondSize },
            layouts,
        );
    } else {
        getLeafLayouts(
            first,
            { ...rect, height: `calc(${rect.height} * ${ratio})` },
            layouts,
        );
        getLeafLayouts(
            second,
            {
                ...rect,
                top: `calc(${rect.top} + calc(${rect.height} * ${ratio}))`,
                height: `calc(${rect.height} * (1 - ${ratio}))`,
            },
            layouts,
        );
    }
}

const SplitNode = memo(function SplitNode({ node }: { node: ITab }) {
    const setSplitRatio = useAppStore((state) => state.setSplitRatio);
    const containerRef = useRef<HTMLDivElement>(null);
    const positionRef = useRef(0);
    const horizontal = node.direction === "horizontal";
    const ratio = Math.max(15, Math.min(85, node.ratio ?? 50));
    positionRef.current = ratio;

    if (!node.child1 && !node.child2) {
        return <div className="WebSSH-Home-SplitPart" />;
    }

    return (
        <div
            ref={containerRef}
            className={`WebSSH-Home-Split WebSSH-Home-Split-${horizontal ? "horizontal" : "vertical"}`}
            style={
                {
                    "--split-part-ratio": `var(${ratioVar(node.key)}, 0.5)`,
                } as React.CSSProperties
            }
        >
            <div className="WebSSH-Home-SplitPart is-first">
                <SplitNode node={node.child1 as ITab} />
            </div>
            <ResizeLine
                direction={horizontal ? "v" : "h"}
                className="WebSSH-Home-SplitResize"
                onMove={({ moveX, moveY }) => {
                    const container = containerRef.current;
                    if (!container) return;
                    const rect = container.getBoundingClientRect();
                    const containerSize = horizontal ? rect.width : rect.height;
                    if (!containerSize) return;
                    const move = horizontal ? moveX : moveY;
                    const next = Math.max(
                        15,
                        Math.min(85, ratio + (move * 100) / containerSize),
                    );
                    positionRef.current = next;
                    container
                        .closest<HTMLElement>(".WebSSH-Home-Pane")
                        ?.style.setProperty(
                            ratioVar(node.key),
                            String(next / 100),
                        );
                }}
                onMoved={() => {
                    setSplitRatio(node.key, positionRef.current / 100);
                }}
            />
            <div className="WebSSH-Home-SplitPart is-second">
                <SplitNode node={node.child2 as ITab} />
            </div>
        </div>
    );
});

const PaneContent = memo(function PaneContent({
    activeChildKey,
    tab,
}: {
    activeChildKey: string;
    tab: ITab;
}) {
    const setActiveChildKey = useAppStore((state) => state.setActiveChildKey);
    const layouts: LeafLayout[] = [];
    getLeafLayouts(
        tab,
        { left: "0%", top: "0%", width: "100%", height: "100%" },
        layouts,
    );

    return (
        <div className="WebSSH-Home-PaneContent">
            {layouts.map(({ tab: leaf, rect }) => (
                <ChildPane
                    key={leaf.viewKey ?? leaf.key}
                    active={leaf.key === activeChildKey}
                    tab={leaf}
                    style={{
                        left: rect.left,
                        top: rect.top,
                        width: rect.width,
                        height: rect.height,
                    }}
                    onMouseDown={() => setActiveChildKey(leaf.key)}
                />
            ))}
        </div>
    );
});

const TabPane = memo(function TabPane({
    active,
    tab,
    className,
}: TabPaneProps) {
    const activeChildKey = tab.activeChildKey ?? tab.key;
    const isSplit = Boolean(tab.child1 || tab.child2);
    let ratioVars: Record<string, string> | undefined;
    if (isSplit) {
        ratioVars = {};
        collectRatioVars(tab, ratioVars);
    }

    return (
        <div
            className={`WebSSH-Home-Pane ${isSplit ? " is-split" : ""}${className ? ` ${className}` : ""}`}
            style={ratioVars as React.CSSProperties | undefined}
            aria-hidden={!active}
        >
            <PaneContent activeChildKey={activeChildKey} tab={tab} />
            {isSplit ? <SplitNode node={tab} /> : null}
        </div>
    );
});

export default TabPane;
