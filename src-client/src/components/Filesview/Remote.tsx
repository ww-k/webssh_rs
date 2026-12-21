import { useMemoizedFn, useRequest } from "ahooks";
import { useEffect, useRef, useState } from "react";

import "./index.css";

import { postFavoriteDirectoryInitialize } from "@/api";
import { getSftpUserDirHome } from "@/api/sftp";
import Loading from "@/components/Loading";
import { isSftpFileUri } from "@/helpers/file_uri";
import getSftpLsMapFiles from "@/helpers/getSftpLsMapFiles";
import transferService from "@/services/transfer";
import useAppStore from "@/store";

import { isSearchUri } from "../Pathbar/search";
import FilesviewBase from "./Base";
import { handleDelete, handleRename } from "./remoteActions";
import handleContextmenu from "./remoteHandleContextmenu";

import type { IViewFileStat } from "@/types";
import type { IFileListDragDropEvent } from "../Filelist/types";

export default function FilesviewRemote({
    baseUrl,
    initialCwd,
    tabKey,
    targetId,
    showAllFiles = false,
    showDirTree = false,
    favoritePath,
    refreshToken = 0,
}: {
    baseUrl: string;
    initialCwd?: string;
    tabKey: string;
    targetId: number;
    showAllFiles?: boolean;
    showDirTree?: boolean;
    favoritePath?: string;
    refreshToken?: number;
}) {
    const [favoriteDirectoriesInitialized, setFavoriteDirectoriesInitialized] =
        useState(false);
    useEffect(() => {
        setFavoriteDirectoriesInitialized(false);
        let active = true;
        postFavoriteDirectoryInitialize(targetId)
            .catch(() => undefined)
            .finally(() => {
                if (active) setFavoriteDirectoriesInitialized(true);
            });
        return () => {
            active = false;
        };
    }, [targetId]);

    const copyData = useAppStore((state) => state.copyData);
    const setCopyData = useAppStore((state) => state.setCopyData);
    const setTabState = useAppStore((state) => state.setTabState);
    const [cwd, setCwd] = useState(
        initialCwd?.startsWith(baseUrl) ? initialCwd : "",
    );
    const [pathHistory, setPathHistory] = useState<string[]>([]);
    const [editingFile, setEditingFile] = useState<IViewFileStat>();
    const previousShowAllFiles = useRef(showAllFiles);

    const pushPathHistory = useMemoizedFn((newPath: string) => {
        setPathHistory((history) => {
            const index = history.indexOf(newPath);
            if (index === 0) {
                return history;
            } else if (index > 0) {
                history.splice(index, 1);
            }
            if (history.length >= 20) {
                history.length = 19;
            }
            return [newPath, ...history];
        });
    });
    const changeCwd = useMemoizedFn((uri: string) => {
        if (cwd && cwd !== uri) {
            pushPathHistory(cwd);
        }
        setCwd(uri);
        setTabState(tabKey, { cwd: uri });
    });
    const setCwdUri = useMemoizedFn((pathOrUri: string) => {
        let uri = pathOrUri;
        if (!isSearchUri(pathOrUri) && !isSftpFileUri(pathOrUri)) {
            uri = `${baseUrl}${pathOrUri}`;
        }
        changeCwd(uri);
    });

    useEffect(() => {
        if (favoritePath) setCwdUri(favoritePath);
    }, [favoritePath, setCwdUri]);

    const {
        data: files = [],
        loading,
        error,
        runAsync: getCwdFiles,
    } = useRequest(
        async () => {
            if (isSearchUri(cwd)) {
                //TODO:
                return [];
            }
            return await getSftpLsMapFiles(cwd, showAllFiles);
        },
        {
            manual: true,
        },
    );

    // Re-fetch only after the hidden-file visibility actually changes. The
    // base view owns the initial and path-change fetches.
    useEffect(() => {
        if (previousShowAllFiles.current === showAllFiles) return;
        previousShowAllFiles.current = showAllFiles;
        if (cwd) void getCwdFiles().catch(() => undefined);
    }, [showAllFiles, cwd, getCwdFiles]);

    useEffect(() => {
        if (refreshToken > 0 && cwd) void getCwdFiles().catch(() => undefined);
    }, [refreshToken, cwd, getCwdFiles]);

    const getHome = useMemoizedFn(() => getSftpUserDirHome(targetId));
    const getDirs = useMemoizedFn(async (fileUrl: string) => {
        const files = await getSftpLsMapFiles(fileUrl);
        return files.filter((file) => file.isDir);
    });
    const onFileDoubleClick = useMemoizedFn((file: IViewFileStat) => {
        if (file.isDir) {
            changeCwd(file.uri);
        }
    });
    const onEnter = useMemoizedFn((file: IViewFileStat) => {
        if (file.isDir) {
            changeCwd(file.uri);
        }
    });
    const onDelete = useMemoizedFn((files: IViewFileStat[]) => {
        handleDelete(files, getCwdFiles);
    });
    const onRename = useMemoizedFn((file: IViewFileStat) => {
        handleRename(file, getCwdFiles);
    });
    const onDrop = useMemoizedFn((event: IFileListDragDropEvent) => {
        const targetUri = event.dropTarget.fileUri || cwd;
        if (!targetUri) return;
        const files = event.dragTarget.files.filter(
            (file): file is File => file instanceof File,
        );
        void Promise.all(
            files.map((file) =>
                transferService.createClientUpload({
                    file,
                    targetUri,
                    relativePath: (file as File & { _relativePath?: string })
                        ._relativePath,
                }),
            ),
        )
            .then(() => getCwdFiles())
            .catch((err) => console.warn("Remote file drop failed", err));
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
            cwd={cwd}
            history={pathHistory}
            files={files}
            loading={loading}
            loadError={!!error}
            posix={true}
            showDirTree={showDirTree}
            setCwd={setCwdUri}
            getDirs={getDirs}
            getHome={getHome}
            getCwdFiles={getCwdFiles}
            editingFile={editingFile}
            enableDragFromOS={true}
            onCloseEditor={() => setEditingFile(undefined)}
            onContextMenu={(files, evt) => {
                handleContextmenu(files, evt, {
                    fileUri: cwd,
                    showAllFiles,
                    copyData,
                    getCwdFiles,
                    setCopyData,
                    onViewEdit: setEditingFile,
                });
            }}
            onFileDoubleClick={onFileDoubleClick}
            onEnter={onEnter}
            onDelete={onDelete}
            onRename={onRename}
            onDrop={onDrop}
        />
    );
}
