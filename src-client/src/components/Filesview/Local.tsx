import { useMemoizedFn, useRequest } from "ahooks";
import { useEffect, useState } from "react";

import "./index.css";

import {
    getFsUserDirDownload,
    getFsUserDirHome,
    postFavoriteDirectoryInitialize,
} from "@/api";
import Loading from "@/components/Loading";
import getFsLsMapFiles, { normalizeLocalPath } from "@/helpers/getFsLsMapFiles";
import { isMSWindows } from "@/helpers/platform";

import FilesviewBase from "./Base";

import type { IViewFileStat } from "@/types";

export type LocalDefaultDirectory = "home" | "downloads";

export default function FilesviewLocal({
    className,
    style,
    initialCwd,
    defaultDirectory = "home",
    multiple,
    isFileSelectable,
    onCwdChange,
    onSelecteChange,
}: {
    className?: string;
    style?: React.CSSProperties;
    initialCwd?: string;
    defaultDirectory?: LocalDefaultDirectory;
    multiple?: boolean;
    isFileSelectable?: (file: IViewFileStat) => boolean;
    onCwdChange?: (cwd: string) => void;
    onSelecteChange?: (files: IViewFileStat[]) => void;
}) {
    const [favoriteDirectoriesInitialized, setFavoriteDirectoriesInitialized] =
        useState(false);
    useEffect(() => {
        let active = true;
        postFavoriteDirectoryInitialize(0)
            .catch(() => undefined)
            .finally(() => {
                if (active) setFavoriteDirectoriesInitialized(true);
            });
        return () => {
            active = false;
        };
    }, []);

    const [cwd, setCwd] = useState(() => normalizeLocalPath(initialCwd || ""));
    const [pathHistory, setPathHistory] = useState<string[]>([]);

    const pushPathHistory = useMemoizedFn((newPath: string) => {
        setPathHistory((history) => {
            const index = history.indexOf(newPath);
            const nextHistory = [...history];
            if (index === 0) {
                return nextHistory;
            } else if (index > 0) {
                nextHistory.splice(index, 1);
            }
            if (nextHistory.length >= 20) {
                nextHistory.length = 19;
            }
            return [newPath, ...nextHistory];
        });
    });

    const setCwdPath = useMemoizedFn((path: string) => {
        const nextPath = normalizeLocalPath(path);
        if (cwd && cwd !== nextPath) {
            pushPathHistory(cwd);
        }
        setCwd(nextPath);
        onCwdChange?.(nextPath);
        onSelecteChange?.([]);
    });

    const {
        data: files = [],
        loading,
        error,
        runAsync: getCwdFiles,
    } = useRequest(async () => await getFsLsMapFiles(cwd), {
        manual: true,
    });

    const getHome = useMemoizedFn(() =>
        defaultDirectory === "downloads"
            ? getFsUserDirDownload()
            : getFsUserDirHome(),
    );
    const getDirs = useMemoizedFn(async (path: string) => {
        const files = await getFsLsMapFiles(path);
        return files.filter((file) => file.isDir);
    });
    const onFileDoubleClick = useMemoizedFn((file: IViewFileStat) => {
        if (file.isDir) {
            setCwdPath(file.uri);
        }
    });
    const onEnter = useMemoizedFn((file: IViewFileStat) => {
        if (file.isDir) {
            setCwdPath(file.uri);
        }
    });

    if (!favoriteDirectoriesInitialized) {
        return (
            <div className="filesviewInitializing">
                <Loading />
            </div>
        );
    }

    return (
        <FilesviewBase
            className={className}
            style={style}
            cwd={cwd}
            history={pathHistory}
            files={files}
            loading={loading}
            loadError={!!error}
            posix={!isMSWindows}
            enableDragFromOS={false}
            setCwd={setCwdPath}
            getDirs={getDirs}
            getHome={getHome}
            getCwdFiles={getCwdFiles}
            multiple={multiple}
            isFileSelectable={isFileSelectable}
            onSelecteChange={onSelecteChange}
            onFileDoubleClick={onFileDoubleClick}
            onEnter={onEnter}
        />
    );
}
