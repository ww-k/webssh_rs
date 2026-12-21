import {
    ApartmentOutlined,
    CodeOutlined,
    EyeOutlined,
    ReloadOutlined,
    UploadOutlined,
} from "@ant-design/icons";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import Button from "@/components/Button";
import FavoriteDirectoryMenu from "@/components/FavoriteDirectoryMenu";
import Tooltip from "@/components/Tooltip";
import UploadProgressOverlay from "@/components/Transfer/UploadProgressOverlay";
import { getFilePath, isSftpFileUri } from "@/helpers/file_uri";
import transferService from "@/services/transfer";
import useAppStore from "@/store";

import renderFsSelector from "../FsSelector/render";
import FilesviewRemote from "./Remote";

import type { ITab } from "@/store";

export default function Filesview({
    tab,
}: {
    tab: ITab;
    [key: string]: unknown;
}) {
    const { t } = useTranslation();
    const path = tab.path ?? "/";
    const openTerminalAt = useAppStore((state) => state.openTerminalAt);
    const [showAllFiles, setShowAllFiles] = useState(false);
    const [showDirTree, setShowDirTree] = useState(true);
    const [refreshToken, setRefreshToken] = useState(0);
    const [favoritePath, setFavoritePath] = useState<string>();
    const { baseUrl, targetId } = useMemo(() => {
        const match = path.match(/\/filesview\/(\d+)/);
        const targetId = match ? parseInt(match[1], 10) : null;
        return { baseUrl: `sftp:${targetId}:`, targetId };
    }, [path]);
    const cwd = useMemo(() => {
        const value = tab.state?.cwd;
        return typeof value === "string" && isSftpFileUri(value)
            ? getFilePath(value)
            : undefined;
    }, [tab.state?.cwd]);

    const uploadToCwd = useCallback(async () => {
        if (typeof tab.state?.cwd !== "string") return;

        let localPaths: string[];
        try {
            localPaths = await renderFsSelector({
                mode: "any",
                multiple: true,
                title: t("files_menu_select_upload_file"),
            });
        } catch {
            return;
        }

        if (localPaths.length === 0) return;
        await transferService.createUploadBatch({
            sources: localPaths,
            targetUri: tab.state.cwd,
            all: false,
        });
        setRefreshToken((value) => value + 1);
    }, [t, tab.state?.cwd]);

    if (!targetId) return <div>missing targetId</div>;

    return (
        <div className="filesview">
            <div className="filesviewToolbar">
                <FavoriteDirectoryMenu
                    onSelect={setFavoritePath}
                    reloadOnOpen
                    targetId={targetId}
                />
                <Tooltip title={t("filesview_open_terminal")}>
                    <Button
                        aria-label={t("filesview_open_terminal")}
                        disabled={!cwd}
                        icon={<CodeOutlined />}
                        onClick={() => openTerminalAt(targetId, cwd, tab.key)}
                        size="small"
                        type="text"
                    />
                </Tooltip>
                <Tooltip title={t("files_menu_upload")}>
                    <Button
                        aria-label={t("files_menu_upload")}
                        disabled={!cwd}
                        icon={<UploadOutlined />}
                        onClick={() => void uploadToCwd()}
                        size="small"
                        type="text"
                    />
                </Tooltip>
                <Tooltip
                    title={t(
                        showAllFiles
                            ? "filesview_hide_hidden_files"
                            : "filesview_show_all_files",
                    )}
                >
                    <Button
                        aria-label={t(
                            showAllFiles
                                ? "filesview_hide_hidden_files"
                                : "filesview_show_all_files",
                        )}
                        aria-pressed={showAllFiles}
                        icon={<EyeOutlined />}
                        onClick={() => setShowAllFiles((value) => !value)}
                        size="small"
                        style={
                            showAllFiles
                                ? { color: "var(--ant-color-primary)" }
                                : undefined
                        }
                        type={showAllFiles ? "default" : "text"}
                    />
                </Tooltip>
                <Tooltip title={t("filesview_dir_tree")}>
                    <Button
                        aria-label={t("filesview_dir_tree")}
                        aria-pressed={showDirTree}
                        icon={<ApartmentOutlined />}
                        onClick={() => setShowDirTree((value) => !value)}
                        size="small"
                        style={
                            showDirTree
                                ? { color: "var(--ant-color-primary)" }
                                : undefined
                        }
                        type={showDirTree ? "default" : "text"}
                    />
                </Tooltip>
                <Tooltip title={t("app_btn_refresh")}>
                    <Button
                        aria-label={t("app_btn_refresh")}
                        icon={<ReloadOutlined />}
                        onClick={() => setRefreshToken((value) => value + 1)}
                        size="small"
                        title={t("app_btn_refresh")}
                        type="text"
                    />
                </Tooltip>
                <UploadProgressOverlay targetId={targetId} />
            </div>
            <FilesviewRemote
                baseUrl={baseUrl}
                favoritePath={favoritePath}
                initialCwd={
                    typeof tab.state?.cwd === "string"
                        ? tab.state.cwd
                        : undefined
                }
                refreshToken={refreshToken}
                tabKey={tab.key}
                targetId={targetId}
                showAllFiles={showAllFiles}
                showDirTree={showDirTree}
            />
        </div>
    );
}
