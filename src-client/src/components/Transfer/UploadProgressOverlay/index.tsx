import { EyeInvisibleOutlined, StopOutlined } from "@ant-design/icons";
import { confirm } from "@ui-sdk/react/alert-dialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import Button from "@/components/Button";
import Progress from "@/components/Progress";
import Tooltip from "@/components/Tooltip";
import transferService from "@/services/transfer";

import type { ITransferTaskStatus, ITransferTreeNode } from "@/api";

const FINISHED_HIDE_DELAY = 1500;
const MIN_TOOLBAR_WIDTH = 480;

const ACTIVE_STATUSES = new Set<ITransferTaskStatus>(["WAIT", "RUN", "PAUSE"]);
const PENDING_STATUSES = new Set<ITransferTaskStatus>(["WAIT", "RUN"]);

const isFileNode = (node: ITransferTreeNode) =>
    node.node_type !== "BATCH" && node.node_type !== "DIRECTORY";

// Only top-level nodes are returned. Cancelling a batch or a directory
// cancels its children on the server, so children are never collected here.
const collectCancellableRoots = (
    nodes: ITransferTreeNode[],
    targetId: number,
): ITransferTreeNode[] =>
    nodes.filter(
        (node) =>
            node.type === "UPLOAD" &&
            node.target_id === targetId &&
            ACTIVE_STATUSES.has(node.status),
    );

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
 * only a progress bar, a cancel button and a hide button, and subscribes to
 * the shared transfer tree so every upload entry point is covered.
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
    const [isToolbarTooNarrow, setIsToolbarTooNarrow] = useState(false);
    const hideTimerRef = useRef<number>(null);
    const hiddenByUserRef = useRef(false);
    const trackedIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => transferService.subscribeTree(setTree), []);

    const uploadNodes = useMemo(
        () => collectUploadFileNodes(tree, targetId),
        [targetId, tree],
    );
    const cancellableRoots = useMemo(
        () => collectCancellableRoots(tree, targetId),
        [targetId, tree],
    );

    const { activeCount, pendingCount, allSucceeded, percent } = useMemo(() => {
        const active = uploadNodes.filter((node) =>
            ACTIVE_STATUSES.has(node.status),
        );
        const pending = active.filter((node) =>
            PENDING_STATUSES.has(node.status),
        );
        const total = active.reduce((sum, node) => sum + (node.total || 0), 0);
        const loaded = active.reduce(
            (sum, node) => sum + (node.loaded || 0),
            0,
        );
        const percent =
            total > 0
                ? Math.min(100, (loaded / total) * 100)
                : active.find((node) => node.status === "RUN")?.percent || 0;
        // The short "done" flash is reserved for uploads that actually
        // completed; cancelled or failed uploads disappear immediately.
        const allSucceeded =
            uploadNodes.length > 0 &&
            uploadNodes.every((node) => node.status === "SUCCESS");

        return {
            activeCount: active.length,
            pendingCount: pending.length,
            allSucceeded,
            percent: Number(percent.toFixed(2)),
        };
    }, [uploadNodes]);

    useEffect(() => {
        const clearHideTimer = () => {
            if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current);
                hideTimerRef.current = null;
            }
        };

        // An upload the user has not seen yet resets the hidden state, so the
        // indicator comes back for the next upload.
        if (uploadNodes.some((node) => !trackedIdsRef.current.has(node.id))) {
            hiddenByUserRef.current = false;
        }
        trackedIdsRef.current = new Set(uploadNodes.map((node) => node.id));

        if (activeCount > 0) {
            clearHideTimer();
            setPhase(hiddenByUserRef.current ? "dismissed" : "active");
            return;
        }

        if (!allSucceeded) {
            clearHideTimer();
            setPhase("dismissed");
            return;
        }

        setPhase((current) => {
            if (current !== "active") return current;
            if (hideTimerRef.current === null) {
                hideTimerRef.current = window.setTimeout(() => {
                    hideTimerRef.current = null;
                    setPhase("dismissed");
                }, FINISHED_HIDE_DELAY);
            }
            return "done";
        });
    }, [activeCount, allSucceeded, uploadNodes]);

    useEffect(
        () => () => {
            if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current);
            }
        },
        [],
    );

    // The overlay is centered in its toolbar parent. Hide it when the toolbar
    // is too narrow to fit the indicator between the toolbar buttons.
    const overlayRef = useCallback((element: HTMLDivElement | null) => {
        const toolbar = element?.parentElement;
        if (!toolbar || typeof ResizeObserver === "undefined") return;

        const update = () =>
            setIsToolbarTooNarrow(toolbar.clientWidth < MIN_TOOLBAR_WIDTH);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(toolbar);
        return () => {
            observer.disconnect();
            setIsToolbarTooNarrow(false);
        };
    }, []);

    if (phase === "dismissed") return null;

    const paused = activeCount > 0 && pendingCount === 0;
    const label = t("transfer_type_upload");
    const percentValue = phase === "done" ? 100 : percent;
    const hide = () => {
        hiddenByUserRef.current = true;
        if (hideTimerRef.current !== null) {
            window.clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
        setPhase("dismissed");
    };
    const cancel = () => {
        const roots = cancellableRoots;
        if (roots.length === 0) return;
        const name =
            roots.length === 1
                ? roots[0].name
                : t("transfer_upload_active_count", { count: roots.length });
        void confirm({
            title: t("transfer_confirm_cancel_title"),
            description: t("transfer_confirm_cancel_content", { name }),
            confirmLabel: t("app_btn_ok"),
            cancelLabel: t("app_btn_cancel"),
        }).then(async (confirmed) => {
            if (!confirmed) return;
            for (const root of roots) {
                await transferService
                    .cancelById(root.id)
                    .catch((err) => console.warn("Cancel upload failed", err));
            }
            await transferService.syncTree().catch(() => undefined);
        });
    };

    return (
        <Tooltip
            title={`${label} ${Math.round(percentValue)}%${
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
                        phase === "done"
                            ? "success"
                            : paused
                              ? "normal"
                              : "active"
                    }
                    value={percentValue}
                />
                {phase === "active" && cancellableRoots.length > 0 && (
                    <Tooltip title={t("app_btn_cancel")}>
                        <Button
                            aria-label={t("app_btn_cancel")}
                            icon={<StopOutlined />}
                            onClick={cancel}
                            size="small"
                            title={t("app_btn_cancel")}
                            type="text"
                        />
                    </Tooltip>
                )}
                <Button
                    aria-label={t("app_btn_hide")}
                    icon={<EyeInvisibleOutlined />}
                    onClick={hide}
                    size="small"
                    title={t("app_btn_hide")}
                    type="text"
                />
            </div>
        </Tooltip>
    );
}
