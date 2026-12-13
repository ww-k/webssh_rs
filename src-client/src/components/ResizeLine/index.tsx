import classNames from "clsx";
import { useCallback, useEffect, useRef } from "react";

import "./index.css";

interface IProps {
    className?: string;
    style?: React.CSSProperties;
    direction?: "h" | "v";
    onMove?: (evt: { moveX: number; moveY: number }) => void;
    onMoved?: () => void;
}

export default function ResizeLine({
    className,
    style,
    direction = "h",
    onMove,
    onMoved,
}: IProps) {
    const rootCls = classNames({
        resizeLineHorizontal: direction === "h",
        resizeLineVertical: direction === "v",
        [className || ""]: className !== "",
    });

    const initInfoRef = useRef<{ x: number; y: number } | undefined>(undefined);
    const onMoveRef = useRef(onMove);
    const onMovedRef = useRef(onMoved);
    onMoveRef.current = onMove;
    onMovedRef.current = onMoved;

    const handleMouseDown = useCallback(
        (e: React.MouseEvent) => {
            if (e.button !== 0) return;
            e.preventDefault();
            initInfoRef.current = {
                x: e.clientX,
                y: e.clientY,
            };
            document.body.classList.add("is-resizing");
            document.body.dataset.resizeDirection = direction;
        },
        [direction],
    );

    useEffect(() => {
        let frame = 0;
        let pendingX = 0;
        let pendingY = 0;

        function flush() {
            frame = 0;
            if (!initInfoRef.current) return;
            onMoveRef.current?.({
                moveX: pendingX - initInfoRef.current.x,
                moveY: pendingY - initInfoRef.current.y,
            });
        }

        function handleMouseMove(e: MouseEvent) {
            if (!initInfoRef.current) {
                return;
            }

            pendingX = e.clientX;
            pendingY = e.clientY;
            if (frame) return;
            frame = requestAnimationFrame(flush);
        }

        function handleMouseUp() {
            if (initInfoRef.current) {
                initInfoRef.current = undefined;
                if (frame) {
                    cancelAnimationFrame(frame);
                    frame = 0;
                    flush();
                }
                document.body.classList.remove("is-resizing");
                delete document.body.dataset.resizeDirection;
                onMovedRef.current?.();
            }
        }

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <div className={rootCls} style={style} onMouseDown={handleMouseDown} />
    );
}
