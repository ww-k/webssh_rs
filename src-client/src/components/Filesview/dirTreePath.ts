import { getFilePath } from "@/helpers/file_uri";

/**
 * 目录树（@pierre/trees）用统一的路径标识：只按 `/` 切分，目录以 `/` 结尾。
 * Filesview 的 cwd 则是另一种格式：远程是 `sftp:1:/path`，本地在 Windows 上是 `C:\path`。
 * 这里负责两种格式之间的互转，转换上下文从当前 cwd 推导，不依赖具体的 target。
 */
export interface ITreePathContext {
    /** cwd 中路径部分之前的前缀，例如 `sftp:1:`、`file://`，本地路径则为空串 */
    prefix: string;
    /** 本地 Windows 路径使用反斜杠 */
    windows: boolean;
}

export function createTreePathContext(
    cwd: string,
    posix: boolean,
): ITreePathContext {
    const filePath = getFilePath(cwd);
    return {
        prefix: cwd.slice(0, cwd.length - filePath.length),
        windows: !posix,
    };
}

/** cwd 格式 → 树路径。传入的必须是目录，结果统一以 `/` 结尾 */
export function toTreePath(cwdFormatPath: string): string {
    const filePath = getFilePath(cwdFormatPath).replace(/\\/g, "/");
    return filePath.endsWith("/") ? filePath : `${filePath}/`;
}

/**
 * 树路径 → cwd 格式，与 Filesview 其它地方使用的格式保持一致：
 * 根目录保留分隔符（`sftp:1:/`、`C:\`），其余目录去掉尾部 `/`
 */
export function fromTreePath(ctx: ITreePathContext, treePath: string): string {
    const withoutTrailing = isTreeRoot(treePath)
        ? treePath
        : treePath.replace(/\/$/, "");
    const filePath = ctx.windows
        ? withoutTrailing.replace(/\//g, "\\")
        : withoutTrailing;
    return `${ctx.prefix}${filePath}`;
}

/** 文件系统根：posix 为 `/`，Windows 为 `C:/` */
export function isTreeRoot(treePath: string): boolean {
    return treePath === "/" || /^[^/]+\/$/.test(treePath);
}

/** 树路径所在的根节点 */
export function getTreeRoot(treePath: string): string {
    return treePath.startsWith("/")
        ? "/"
        : treePath.slice(0, treePath.indexOf("/") + 1);
}

/** 目录及其全部祖先目录，从根开始：`/a/b/` → `["/", "/a/", "/a/b/"]` */
export function getAncestorDirs(treePath: string): string[] {
    const root = getTreeRoot(treePath);
    const result = [root];
    let current = root;
    for (const part of treePath.slice(root.length).split("/")) {
        if (!part) continue;
        current = `${current}${part}/`;
        result.push(current);
    }
    return result;
}
