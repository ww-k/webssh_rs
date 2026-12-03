import { CodeOutlined, EyeOutlined, ReloadOutlined } from "@ant-design/icons";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import Button from "@/components/Button";
import FavoriteDirectoryMenu from "@/components/FavoriteDirectoryMenu";
import Tooltip from "@/components/Tooltip";
import { getFilePath, isSftpFileUri } from "@/helpers/file_uri";
import useAppStore from "@/store";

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
            />
        </div>
    );
}
