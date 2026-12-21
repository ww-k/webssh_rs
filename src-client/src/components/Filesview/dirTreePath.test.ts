import { expect, test } from "@rstest/core";

import {
    createTreePathContext,
    fromTreePath,
    getAncestorDirs,
    getTreeRoot,
    isTreeRoot,
    toTreePath,
} from "./dirTreePath";

test("[dirTreePath] remote posix: cwd <-> tree path", () => {
    const ctx = createTreePathContext("sftp:1:/Users/test", true);
    expect(ctx).toEqual({ prefix: "sftp:1:", windows: false });

    expect(toTreePath("sftp:1:/")).toBe("/");
    expect(toTreePath("sftp:1:/Users/test")).toBe("/Users/test/");
    // getDirs 返回的子目录 uri
    expect(toTreePath("sftp:1:/Users/test/Documents")).toBe(
        "/Users/test/Documents/",
    );

    expect(fromTreePath(ctx, "/")).toBe("sftp:1:/");
    expect(fromTreePath(ctx, "/Users/test/")).toBe("sftp:1:/Users/test");
});

test("[dirTreePath] local windows: cwd <-> tree path", () => {
    const ctx = createTreePathContext("C:\\Users\\test", false);
    expect(ctx).toEqual({ prefix: "", windows: true });

    expect(toTreePath("C:\\")).toBe("C:/");
    expect(toTreePath("C:\\Users\\test")).toBe("C:/Users/test/");
    expect(toTreePath("C:\\Users\\test\\Documents")).toBe(
        "C:/Users/test/Documents/",
    );

    expect(fromTreePath(ctx, "C:/")).toBe("C:\\");
    expect(fromTreePath(ctx, "C:/Users/test/")).toBe("C:\\Users\\test");
});

test("[dirTreePath] local posix: cwd <-> tree path", () => {
    const ctx = createTreePathContext("/home/test", true);
    expect(ctx).toEqual({ prefix: "", windows: false });
    expect(toTreePath("/home/test")).toBe("/home/test/");
    expect(fromTreePath(ctx, "/home/test/")).toBe("/home/test");
});

test("[dirTreePath] root helpers", () => {
    expect(isTreeRoot("/")).toBe(true);
    expect(isTreeRoot("C:/")).toBe(true);
    expect(isTreeRoot("/home/")).toBe(false);

    expect(getTreeRoot("/")).toBe("/");
    expect(getTreeRoot("/home/test/")).toBe("/");
    expect(getTreeRoot("C:/Users/test/")).toBe("C:/");
});

test("[dirTreePath] ancestors from root to the directory itself", () => {
    expect(getAncestorDirs("/")).toEqual(["/"]);
    expect(getAncestorDirs("/home/")).toEqual(["/", "/home/"]);
    expect(getAncestorDirs("/home/test/projects/app/")).toEqual([
        "/",
        "/home/",
        "/home/test/",
        "/home/test/projects/",
        "/home/test/projects/app/",
    ]);
    expect(getAncestorDirs("C:/")).toEqual(["C:/"]);
    expect(getAncestorDirs("C:/Users/test/")).toEqual([
        "C:/",
        "C:/Users/",
        "C:/Users/test/",
    ]);
});
