import { CloseOutlined } from "@ant-design/icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import Button from "@/components/Button";
import Progress from "@/components/Progress";
import Tooltip from "@/components/Tooltip";
import transferService from "@/services/transfer";

import type { ITransferTaskStatus, ITransferTreeNode } from "@/api";

const FINISHED_HIDE_DELAY = 1500;
const ACTIVE_STATUSES = new Set<ITransferTaskStatus>(["WAIT", "RUN", "PAUSE"]);
const PENDING_STATUSES = new Set<ITransferTaskStatus>(["WAIT", "RUN"]);

const isFileNode = (node: ITransferTreeNode) =>
    node.node_type !== "BATCH" && node.node_type !== "DIRECTORY";

const collectUploadFileNodes = (
    nodes: ITransferTreeNode[],
    targetId: number,
    result: ITransferTreeNode[] = [],
): ITransferTreeNode[] => {
    for (const node of nodes) {
        if (node.type === "UPLOAD" && node.target_id === targetId) {
            if (isFileNode(node)) result.push(node);
            if (node.children?.length) {
                collectUploadFileNodes(node.children, targetId, result);
            }
        }
    }
    return result;
};

type UploadPhase = "active" | "done" | "dismissed";

/**
 * Minimal floating upload indicator rendered inside a view toolbar. It shows
 * only a progress bar and a close button, and subscribes to the shared
 * transfer tree so every upload entry point is covered.
 */
export default function UploadProgressOverlay({
    targetId,
}: {
    targetId: number;
}) {
    const { t } = useTranslation();
    const [tree, setTree] = useState<ITransferTreeNode[]>(() =>
        transferService.getTree(),
    );
    const [phase, setPhase] = useState<UploadPhase>("dismissed");
    const hideTimerRef = useRef<number>(null);
    const wasActiveRef = useRef(false);
    const dismissedRef = useRef(false);
    const seenIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => transferService.subscribeTree(setTree), []);

    const uploadNodes = useMemo(
        () => collectUploadFileNodes(tree, targetId),
        [targetId, tree],
    );

    const summary = useMemo(() => {
        const nodes = uploadNodes;
        const active = nodes.filter((node) => ACTIVE_STATUSES.has(node.status));
        const pending = active.filter((node) =>
            PENDING_STATUSES.has(node.status),
        );
        const failed = nodes.filter((node) => node.status === "FAIL");
        const total = active.reduce((sum, node) => sum + (node.total || 0), 0);
        const loaded = active.reduce(
            (sum, node) => sum + (node.loaded || 0),
            0,
        );
        const percent =
            total > 0
                ? Math.min(100, (loaded / total) * 100)
                : active.find((node) => node.status === "RUN")?.percent || 0;

        return {
            activeCount: active.length,
            pendingCount: pending.length,
            failedCount: failed.length,
            percent: Number(percent.toFixed(2)),
        };
    }, [uploadNodes]);

    const { activeCount, failedCount } = summary;

    useEffect(() => {
        if (uploadNodes.some((node) => !seenIdsRef.current.has(node.id))) {
            dismissedRef.current = false;
        }
        seenIdsRef.current = new Set(uploadNodes.map((node) => node.id));

        if (activeCount > 0) {
            if (dismissedRef.current) return;
            wasActiveRef.current = true;
            if (hideTimerRef.current) {
                window.clearTimeout(hideTimerRef.current);
                hideTimerRef.current = null;
            }
            if (phase !== "active") setPhase("active");
            return;
        }

        if (!wasActiveRef.current) {
            dismissedRef.current = false;
            if (phase !== "dismissed") setPhase("dismissed");
            return;
        }

        wasActiveRef.current = false;
        if (phase !== "done") setPhase("done");
        if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = window.setTimeout(() => {
            setPhase("dismissed");
            hideTimerRef.current = null;
        }, FINISHED_HIDE_DELAY);
        return () => {
            if (hideTimerRef.current) {
                window.clearTimeout(hideTimerRef.current);
                hideTimerRef.current = null;
            }
        };
    }, [activeCount, phase, uploadNodes]);

    useEffect(
        () => () => {
            if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
        },
        [],
    );

    const [isToolbarTooNarrow, setIsToolbarTooNarrow] = useState(false);

    // The overlay is centered in its toolbar parent. Hide it when the toolbar
    // is too narrow to fit the indicator between the toolbar buttons.
    const overlayRef = useCallback((element: HTMLDivElement | null) => {
        const toolbar = element?.parentElement;
        if (!toolbar || typeof ResizeObserver === "undefined") return;

        const update = () => setIsToolbarTooNarrow(toolbar.clientWidth < 480);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(toolbar);
        return () => {
            observer.disconnect();
            setIsToolbarTooNarrow(false);
        };
    }, []);

    if (phase === "dismissed") return null;

    const paused = activeCount > 0 && summary.pendingCount === 0;
    const failed = activeCount === 0 && failedCount > 0;
    const label = t("transfer_type_upload");
    const percent = phase === "done" ? 100 : summary.percent;
    const dismiss = () => {
        dismissedRef.current = true;
        if (hideTimerRef.current) {
            window.clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
        setPhase("dismissed");
    };

    return (
        <Tooltip
            title={`${label} ${Math.round(percent)}%${
                paused ? ` · ${t("transfer_status_paused")}` : ""
            }`}
        >
            <div
                ref={overlayRef}
                aria-label={label}
                aria-live="polite"
                className={`uploadProgressOverlay${isToolbarTooNarrow ? " is-hidden" : ""}`}
                role="status"
            >
                <Progress
                    status={
                        failed
                            ? "exception"
                            : phase === "done"
                              ? "success"
                              : paused
                                ? "normal"
                                : "active"
                    }
                    value={percent}
                />
                <Button
                    aria-label={t("app_btn_close")}
                    icon={<CloseOutlined />}
                    onClick={dismiss}
                    size="small"
                    type="text"
                />
            </div>
        </Tooltip>
    );
}
