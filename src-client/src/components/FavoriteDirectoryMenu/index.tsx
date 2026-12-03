import {
    DesktopOutlined,
    DownloadOutlined,
    DownOutlined,
    FileTextOutlined,
    FolderOutlined,
    HomeOutlined,
    LaptopOutlined,
} from "@ant-design/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import {
    getFavoriteDirectoryList,
    postFavoriteDirectoryInitialize,
} from "@/api";
import Button from "@/components/Button";
import FavoritesDirOutlined from "@/components/icons/FavoritesDirOutlined";
import {
    favoriteDirectoryToMenuItem,
    getFavoriteDirectoryDefaultKind,
} from "@/components/Pathbar/favorite_directory";
import Tooltip from "@/components/Tooltip";

import type { IFavoriteDirectoryMenuItem } from "@/components/Pathbar/favorite_directory";

interface FavoriteDirectoryMenuProps {
    targetId?: number;
    initialize?: boolean;
    disabled?: boolean;
    reloadOnOpen?: boolean;
    onSelect: (path: string) => void;
}

export default function FavoriteDirectoryMenu({
    targetId,
    initialize = false,
    disabled = false,
    reloadOnOpen = false,
    onSelect,
}: FavoriteDirectoryMenuProps) {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const [directories, setDirectories] = useState<
        IFavoriteDirectoryMenuItem[]
    >([]);
    const [loaded, setLoaded] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const requestIdRef = useRef(0);

    const loadDirectories = useCallback(() => {
        const requestId = ++requestIdRef.current;
        setLoaded(false);

        if (targetId === undefined) {
            setDirectories([]);
            setLoaded(true);
            return;
        }

        const request = initialize
            ? postFavoriteDirectoryInitialize(targetId).catch(() => undefined)
            : Promise.resolve();

        void request
            .then(() => getFavoriteDirectoryList(targetId))
            .then((list) => {
                if (requestId !== requestIdRef.current) return;
                setDirectories(list.map(favoriteDirectoryToMenuItem));
                setLoaded(true);
            })
            .catch(() => {
                if (requestId !== requestIdRef.current) return;
                setDirectories([]);
                setLoaded(true);
            });
    }, [initialize, targetId]);

    useEffect(() => {
        setVisible(false);
        loadDirectories();

        return () => {
            requestIdRef.current += 1;
        };
    }, [loadDirectories]);

    useEffect(() => {
        if (!visible) return;

        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target;
            if (target instanceof Node && !menuRef.current?.contains(target)) {
                setVisible(false);
            }
        };

        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [visible]);

    const handleSelect = useCallback(
        (path: string) => {
            onSelect(path);
            setVisible(false);
        },
        [onSelect],
    );

    return (
        <div className="favoriteDirectoryMenuBox" ref={menuRef}>
            <Tooltip title={t("terminal_favorite_directory_title")}>
                <Button
                    aria-label={t("terminal_favorite_directory_list")}
                    aria-expanded={visible}
                    disabled={disabled || !loaded}
                    icon={visible ? <DownOutlined /> : <FavoritesDirOutlined />}
                    onClick={(event) => {
                        event.stopPropagation();
                        if (reloadOnOpen) loadDirectories();
                        setVisible((current) => !current);
                    }}
                    size="small"
                    type="text"
                />
            </Tooltip>
            {visible && (
                <ul className="favoriteDirectoryMenu">
                    {!loaded ? (
                        <li className="favoriteDirectoryMenuEmpty">
                            {t("terminal_favorite_directory_loading")}
                        </li>
                    ) : directories.length === 0 ? (
                        <li className="favoriteDirectoryMenuEmpty">
                            {t("terminal_favorite_directory_empty")}
                        </li>
                    ) : (
                        directories.map((item) => {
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
                                        onClick={() => handleSelect(item.path)}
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
}
