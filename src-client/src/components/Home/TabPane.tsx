import { memo, useRef } from "react";

import useAppStore, { type ITab } from "@/store";

import ResizeLine from "../ResizeLine";
import useResizeLine from "../ResizeLine/useResizeLine";
import ChildPane from "./ChildPane";

interface TabPaneProps {
    active: boolean;
    tab: ITab;
    className?: string;
}

interface PaneRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

interface LeafLayout {
    tab: ITab;
    rect: PaneRect;
}

function getLeafLayouts(node: ITab, rect: PaneRect, layouts: LeafLayout[]) {
    if (!node.child1 && !node.child2) {
        layouts.push({ tab: node, rect });
        return;
    }

    const ratio = Math.max(15, Math.min(85, node.ratio ?? 50)) / 100;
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

    if (node.direction === "horizontal") {
        const firstWidth = rect.width * ratio;
        getLeafLayouts(first, { ...rect, width: firstWidth }, layouts);
        getLeafLayouts(
            second,
            {
                ...rect,
                left: rect.left + firstWidth,
                width: rect.width - firstWidth,
            },
            layouts,
        );
    } else {
        const firstHeight = rect.height * ratio;
        getLeafLayouts(first, { ...rect, height: firstHeight }, layouts);
        getLeafLayouts(
            second,
            {
                ...rect,
                top: rect.top + firstHeight,
                height: rect.height - firstHeight,
            },
            layouts,
        );
    }
}

const SplitNode = memo(function SplitNode({ node }: { node: ITab }) {
    const setSplitRatio = useAppStore((state) => state.setSplitRatio);
    const containerRef = useRef<HTMLDivElement>(null);
    const horizontal = node.direction === "horizontal";
    const ratio = Math.max(15, Math.min(85, node.ratio ?? 50));
    const [position, onResizeMove, onResizeDone] = useResizeLine(
        ratio,
        () => containerRef.current as HTMLElement,
        horizontal ? "v" : "h",
        (nextPosition) => setSplitRatio(node.key, nextPosition / 100),
    );

    if (!node.child1 && !node.child2) {
        return <div className="WebSSH-Home-SplitPart" />;
    }

    return (
        <div
            ref={containerRef}
            className={`WebSSH-Home-Split WebSSH-Home-Split-${horizontal ? "horizontal" : "vertical"}`}
        >
            <div
                className="WebSSH-Home-SplitPart"
                style={{ flex: `${position / 100} 1 0` }}
            >
                <SplitNode node={node.child1 as ITab} />
            </div>
            <ResizeLine
                direction={horizontal ? "v" : "h"}
                className="WebSSH-Home-SplitResize"
                onMove={onResizeMove}
                onMoved={() => {
                    onResizeDone();
                    setSplitRatio(node.key, position / 100);
                }}
            />
            <div
                className="WebSSH-Home-SplitPart"
                style={{ flex: `${1 - position / 100} 1 0` }}
            >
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
    getLeafLayouts(tab, { left: 0, top: 0, width: 100, height: 100 }, layouts);

    return (
        <div className="WebSSH-Home-PaneContent">
            {layouts.map(({ tab: leaf, rect }) => (
                <ChildPane
                    key={leaf.viewKey ?? leaf.key}
                    active={leaf.key === activeChildKey}
                    tab={leaf}
                    style={{
                        position: "absolute",
                        left: `${rect.left}%`,
                        top: `${rect.top}%`,
                        width: `${rect.width}%`,
                        height: `${rect.height}%`,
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

    return (
        <div
            className={`WebSSH-Home-Pane ${isSplit ? " is-split" : ""}${className ? ` ${className}` : ""}`}
            aria-hidden={!active}
        >
            <PaneContent activeChildKey={activeChildKey} tab={tab} />
            {isSplit ? <SplitNode node={tab} /> : null}
        </div>
    );
});

export default TabPane;
