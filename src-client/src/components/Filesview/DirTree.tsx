import { FileTree, useFileTree } from "@pierre/trees/react";
import { useMemoizedFn } from "ahooks";
import classNames from "clsx";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import "./DirTree.css";

import { isSearchUri } from "@/components/Pathbar/search";

import ResizeLine from "../ResizeLine";
import {
    createTreePathContext,
    fromTreePath,
    getAncestorDirs,
    getTreeRoot,
    toTreePath,
} from "./dirTreePath";

import type { FileTreeChildLoader } from "@pierre/trees";
import type { IViewFileStat } from "@/types";

type IProps = {
    className?: string;
    /** 当前目录：远程为 sftp uri，本地为文件路径 */
    cwd: string;
    posix?: boolean;
    /** 树的宽度（px），由父组件控制 */
    width?: number;
    getDirs: (fileUrlOrPath: string) => Promise<IViewFileStat[]>;
    onNavigate: (fileUrlOrPath: string) => void;
    /** 宽度拖拽回调，参数是相对按下位置的位移 */
    onResizeMove?: (evt: { moveX: number; moveY: number }) => void;
    onResizeMoved?: () => void;
};

/** 一个真实（非搜索态）的 cwd 及其对应的树路径 */
type ILocation = Pick<IProps, "cwd"> & { treePath: string };

/** 树行高，与 Filelist 的行高保持一致 */
const ITEM_HEIGHT = 24;
/** 标记文件系统根节点（posix 根的路径名为空），由样式补上标签 */
const ROOT_ATTRIBUTE = "data-filesview-root";
/** 根节点标签，由宿主上的 CSS 变量提供，便于国际化 */
const ROOT_LABEL_VAR = "--filesview-dir-tree-root-label";

function getFolderLabels(t: ReturnType<typeof useTranslation>["t"]) {
    return {
        folderLoading: t("dir_tree_folder_loading"),
        folderLoadError: t("dir_tree_folder_load_error"),
    };
}

/**
 * Filesview 的目录树侧栏（@pierre/trees）。
 * 目录在展开时通过 getDirs 懒加载，点击目录切换 cwd，cwd 变化时自动展开并高亮对应节点。
 */
export default function DirTree(props: IProps) {
    const { cwd } = props;
    // 搜索态的 cwd 不是真实路径，保留上一次的位置让树保持不动
    const [previousLocation, setPreviousLocation] = useState<ILocation>();
    const location = useMemo<ILocation | undefined>(() => {
        if (!cwd || isSearchUri(cwd)) return;
        return { cwd, treePath: toTreePath(cwd) };
    }, [cwd]);
    if (location && location.cwd !== previousLocation?.cwd) {
        setPreviousLocation(location);
    }
    const current = location ?? previousLocation;
    if (!current) return null;
    // 根节点变化（例如切换盘符）时重建模型
    return (
        <DirTreeModel
            key={getTreeRoot(current.treePath)}
            {...props}
            cwd={current.cwd}
            treePath={current.treePath}
        />
    );
}

function DirTreeModel({
    className,
    cwd,
    posix,
    width,
    treePath,
    getDirs,
    onNavigate,
    onResizeMove,
    onResizeMoved,
}: IProps & { treePath: string }) {
    const { t } = useTranslation();
    const root = getTreeRoot(treePath);
    const context = useMemo(
        () => createTreePathContext(cwd, posix === true),
        [cwd, posix],
    );

    // useFileTree 只在创建时读取选项，回调需要通过 useMemoizedFn 读取最新的值
    const loadChildren = useMemoizedFn<FileTreeChildLoader>(
        async (directory) => {
            const dirs = await getDirs(fromTreePath(context, directory));
            const paths = dirs.map((dir) => toTreePath(dir.uri));
            // 子目录的内容未知，交给 loadOnExpand 在展开时再加载
            return { paths, unloadedDirectories: paths };
        },
    );

    const handleSelectionChange = useMemoizedFn((paths: readonly string[]) => {
        const last = paths[paths.length - 1];
        if (!last) return;
        const target = fromTreePath(context, last);
        // 高亮 cwd 引起的选中变化不需要再导航
        if (target === cwd) return;
        onNavigate(target);
    });

    const { model } = useFileTree({
        // 文件管理器的目录树应与文件系统 1:1 对应，不压缩单子目录
        flattenEmptyDirectories: false,
        initialExpandedPaths: [root],
        itemHeight: ITEM_HEIGHT,
        labels: getFolderLabels(t),
        onSelectionChange: handleSelectionChange,
        // 根目录必须同时出现在 paths 里，才能被标记为未加载
        paths: [root],
        getRowAttributes: (row) =>
            row.path === root && row.name === ""
                ? { [ROOT_ATTRIBUTE]: "/" }
                : undefined,
        unsafeCSS: `[${ROOT_ATTRIBUTE}] > [data-item-section="content"]::before { content: var(${ROOT_LABEL_VAR}, "/"); }`,
        unloadedDirectories: [root],
    });

    useEffect(() => {
        model.setLabels(getFolderLabels(t));
    }, [model, t]);

    useEffect(() => {
        const connection = model.loadOnExpand(loadChildren);
        return () => connection.dispose();
    }, [model, loadChildren]);

    // cwd 变化时展开祖先目录；未加载的祖先会随展开被逐级请求，等节点出现后再高亮并滚动到位
    useEffect(() => {
        const expanded = new Set(model.getExpandedPaths());
        for (const dir of getAncestorDirs(treePath)) {
            expanded.add(dir);
        }
        model.setExpandedPaths([...expanded]);

        let finished = false;
        let unsubscribe: (() => void) | undefined;
        const reveal = () => {
            if (finished || !model.getItem(treePath)) return;
            finished = true;
            unsubscribe?.();
            for (const selected of model.getSelectedPaths()) {
                model.getItem(selected)?.deselect();
            }
            model.getItem(treePath)?.select();
            model.scrollToPath(treePath, { focus: false });
        };
        reveal();
        if (!finished) {
            unsubscribe = model.subscribe(reveal);
        }
        return () => {
            finished = true;
            unsubscribe?.();
        };
    }, [model, treePath]);

    return (
        <div
            className="filesviewDirTreeWrap"
            style={width === undefined ? undefined : { width }}
        >
            <FileTree
                aria-label={t("filesview_dir_tree")}
                className={classNames("filesviewDirTree", className)}
                model={model}
                // content 只接受字符串，变量值需要带上引号
                style={
                    {
                        [ROOT_LABEL_VAR]: JSON.stringify(
                            t("pathbar_favorite_directory_default_/"),
                        ),
                    } as React.CSSProperties
                }
            />
            <ResizeLine
                className="filesviewDirTreeResizeHandle"
                direction="v"
                onMove={onResizeMove}
                onMoved={onResizeMoved}
            />
        </div>
    );
}
