import { useEffect, useRef, useState } from "react";

interface IMouseMoveInfo {
    moveX: number;
    moveY: number;
}

/**
 * 异步动作包装, 自动添加loading状态
 */
export default function useResizeLine(
    initPosition: number,
    getContainer: () => HTMLElement,
    direction: "h" | "v" = "h",
): [number, (mouseMoveInfo: IMouseMoveInfo) => void, () => void] {
    const [position, setPosition] = useState(initPosition);
    const seperatorPositionRef = useRef<{
        _seperatorPosition?: number;
        _containerSize?: number;
    }>({
        _seperatorPosition: undefined,
        _containerSize: undefined,
    });

    useEffect(() => {
        setPosition(initPosition);
        seperatorPositionRef.current = {
            _seperatorPosition: undefined,
            _containerSize: undefined,
        };
    }, [initPosition]);

    function resizeHandle(e: IMouseMoveInfo) {
        const info = seperatorPositionRef.current;
        const container = getContainer();
        if (info._seperatorPosition === undefined && container) {
            info._seperatorPosition = position;
            const rect = container.getBoundingClientRect();
            info._containerSize = direction === "h" ? rect.height : rect.width;
        }

        if (!info._seperatorPosition || !info._containerSize) return;

        const move = direction === "h" ? e.moveY : e.moveX;
        setPosition(
            Math.max(
                0,
                Math.min(
                    100,
                    info._seperatorPosition +
                        (move * 100) / info._containerSize,
                ),
            ),
        );
    }

    function resizeDoneHandle() {
        seperatorPositionRef.current._seperatorPosition = undefined;
    }

    return [position, resizeHandle, resizeDoneHandle];
}
