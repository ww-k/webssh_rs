import { memo } from "react";

import useAppStore from "@/store";

import Filesview from "../Filesview";
import TargetList from "../Target/List";
import Terminal from "../Terminal";

import type { CSSProperties } from "react";
import type { ITab } from "@/store";

interface ChildPaneProps {
    active: boolean;
    tab: ITab;
    className?: string;
    left: string;
    top: string;
    width: string;
    height: string;
}

const ChildPane = memo(function ChildPane({
    active,
    tab,
    className,
    left,
    top,
    width,
    height,
}: ChildPaneProps) {
    const setActiveChildKey = useAppStore((state) => state.setActiveChildKey);
    const path = tab.path ?? "/";
    let children: React.JSX.Element;
    switch (true) {
        case path.startsWith("/terminal/"):
            children = <Terminal active={active} tab={tab} />;
            break;
        case path.startsWith("/filesview/"):
            children = <Filesview tab={tab} />;
            break;
        default:
            children = <TargetList tab={tab} />;
            break;
    }

    return (
        <div
            className={`WebSSH-Home-ChildPane${active ? " is-active" : ""}${className ? ` ${className}` : ""}`}
            style={{ left, top, width, height } satisfies CSSProperties}
            aria-hidden={!active}
            onMouseDown={() => setActiveChildKey(tab.key)}
        >
            {children}
        </div>
    );
});

export default ChildPane;
