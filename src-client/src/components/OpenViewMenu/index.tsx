import { PlusOutlined } from "@ant-design/icons";
import {
    Columns2PlusLeft,
    Columns2PlusRight,
    Rows2PlusBottom,
    Rows2PlusTop,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import Button from "@/components/Button";
import Tooltip from "@/components/Tooltip";

import type { ReactNode } from "react";
import type { SplitPlacement } from "@/store";

export const splitPlacements: SplitPlacement[] = [
    "right",
    "left",
    "bottom",
    "top",
];

const placementIcons: Record<SplitPlacement, ReactNode> = {
    left: <Columns2PlusLeft aria-hidden="true" />,
    right: <Columns2PlusRight aria-hidden="true" />,
    top: <Rows2PlusTop aria-hidden="true" />,
    bottom: <Rows2PlusBottom aria-hidden="true" />,
};

interface OpenViewMenuProps {
    /** Tooltip and accessible label for the trigger button. */
    label: string;
    icon: ReactNode;
    disabled?: boolean;
    onOpenTab: () => void;
    onOpenBeside: (placement: SplitPlacement) => void;
}

/**
 * Toolbar trigger that opens a view either in a new tab or beside the
 * current pane (left/right/top/bottom split).
 */
export default function OpenViewMenu({
    label,
    icon,
    disabled = false,
    onOpenTab,
    onOpenBeside,
}: OpenViewMenuProps) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const boxRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target;
            if (target instanceof Node && !boxRef.current?.contains(target)) {
                setOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };

        document.addEventListener("pointerdown", handlePointerDown, true);
        document.addEventListener("keydown", handleKeyDown, true);
        return () => {
            document.removeEventListener(
                "pointerdown",
                handlePointerDown,
                true,
            );
            document.removeEventListener("keydown", handleKeyDown, true);
        };
    }, [open]);

    const select = useCallback((action: () => void) => {
        setOpen(false);
        action();
    }, []);

    return (
        <div className="openViewMenuBox" ref={boxRef}>
            <Tooltip title={label}>
                <Button
                    aria-expanded={open}
                    aria-haspopup="menu"
                    aria-label={label}
                    disabled={disabled}
                    icon={icon}
                    onClick={(event) => {
                        event.stopPropagation();
                        setOpen((current) => !current);
                    }}
                    size="small"
                    type="text"
                />
            </Tooltip>
            {open ? (
                <div className="openViewMenuPopup" role="menu">
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => select(onOpenTab)}
                    >
                        <PlusOutlined />
                        <span>{t("open_view_new_tab")}</span>
                    </button>
                    {splitPlacements.map((placement) => (
                        <button
                            key={placement}
                            type="button"
                            role="menuitem"
                            onClick={() =>
                                select(() => onOpenBeside(placement))
                            }
                        >
                            {placementIcons[placement]}
                            <span>{t(`open_view_split_${placement}`)}</span>
                        </button>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
