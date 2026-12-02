import {
    CodeOutlined,
    DesktopOutlined,
    DownloadOutlined,
    DownOutlined,
    EyeOutlined,
    FileTextOutlined,
    FolderOutlined,
    HomeOutlined,
    LaptopOutlined,
    ReloadOutlined,
} from "@ant-design/icons";
import { useMemoizedFn } from "ahooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import { getFavoriteDirectoryList } from "@/api";
import Button from "@/components/Button";
import FavoritesDirOutlined from "@/components/icons/FavoritesDirOutlined";
import {
    favoriteDirectoryToMenuItem,
    getFavoriteDirectoryDefaultKind,
} from "@/components/Pathbar/favorite_directory";
import Tooltip from "@/components/Tooltip";
import { getFilePath, isSftpFileUri } from "@/helpers/file_uri";
import useAppStore from "@/store";

import FilesviewRemote from "./Remote";

import type { IFavoriteDirectoryMenuItem } from "@/components/Pathbar/favorite_directory";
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
    const [favoriteMenuVisible, setFavoriteMenuVisible] = useState(false);
    const [favoriteDirectories, setFavoriteDirectories] = useState<
        IFavoriteDirectoryMenuItem[]
    >([]);
    const [favoriteDirectoriesLoaded, setFavoriteDirectoriesLoaded] =
        useState(false);
    const favoriteMenuRef = useRef<HTMLDivElement>(null);
    const favoriteRequestId = useRef(0);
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

    const loadFavoriteDirectories = useMemoizedFn(() => {
        const requestId = ++favoriteRequestId.current;
        setFavoriteDirectoriesLoaded(false);
        void getFavoriteDirectoryList(targetId ?? 0)
            .then((list) => {
                if (requestId !== favoriteRequestId.current) return;
                setFavoriteDirectories(list.map(favoriteDirectoryToMenuItem));
                setFavoriteDirectoriesLoaded(true);
            })
            .catch(() => {
                if (requestId !== favoriteRequestId.current) return;
                setFavoriteDirectories([]);
                setFavoriteDirectoriesLoaded(true);
            });
    });

    useEffect(() => {
        setFavoriteMenuVisible(false);
        loadFavoriteDirectories();
        return () => {
            favoriteRequestId.current += 1;
        };
    }, [loadFavoriteDirectories]);

    useEffect(() => {
        if (!favoriteMenuVisible) return;
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target;
            if (
                target instanceof Node &&
                !favoriteMenuRef.current?.contains(target)
            ) {
                setFavoriteMenuVisible(false);
            }
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [favoriteMenuVisible]);

    if (!targetId) return <div>missing targetId</div>;

    const favoriteDirectoryMenu = (
        <div
            className="filesviewFavoriteDirectoryMenuBox"
            ref={favoriteMenuRef}
        >
            <Tooltip title={t("pathbar_favorite_directory_list")}>
                <Button
                    aria-label={t("pathbar_favorite_directory_list")}
                    aria-expanded={favoriteMenuVisible}
                    disabled={!favoriteDirectoriesLoaded}
                    icon={
                        favoriteMenuVisible ? (
                            <DownOutlined />
                        ) : (
                            <FavoritesDirOutlined />
                        )
                    }
                    onClick={(event) => {
                        event.stopPropagation();
                        loadFavoriteDirectories();
                        setFavoriteMenuVisible((visible) => !visible);
                    }}
                    size="small"
                    type="text"
                />
            </Tooltip>
            {favoriteMenuVisible && (
                <ul className="filesviewFavoriteDirectoryMenu">
                    {favoriteDirectories.length === 0 ? (
                        <li className="filesviewFavoriteDirectoryEmpty">
                            {t("terminal_favorite_directory_empty")}
                        </li>
                    ) : (
                        favoriteDirectories.map((item) => {
                            const defaultKind =
                                getFavoriteDirectoryDefaultKind(item);
                            const name = defaultKind
                                ? t(
                                      `pathbar_favorite_directory_default_${defaultKind}`,
                                  )
                                : item.name;
                            let icon = <FolderOutlined />;
                            switch (defaultKind) {
                                case "/":
                                    icon = <LaptopOutlined />;
                                    break;
                                case "Home":
                                    icon = <HomeOutlined />;
                                    break;
                                case "Desktop":
                                    icon = <DesktopOutlined />;
                                    break;
                                case "Documents":
                                    icon = <FileTextOutlined />;
                                    break;
                                case "Downloads":
                                    icon = <DownloadOutlined />;
                                    break;
                            }
                            return (
                                <li key={item.path}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFavoritePath(item.path);
                                            setFavoriteMenuVisible(false);
                                        }}
                                    >
                                        {icon}
                                        <span>{name}</span>
                                    </button>
                                </li>
                            );
                        })
                    )}
                </ul>
            )}
        </div>
    );

    return (
        <div className="filesview">
            <div className="filesviewToolbar">
                {favoriteDirectoryMenu}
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
