import { expect, test } from "@rstest/core";

import formatDateTime from "./formatDateTime";

test("formatDateTime pads each date/time part", () => {
    const timestamp = new Date(2025, 0, 2, 3, 4, 5).getTime();

    expect(formatDateTime(timestamp)).toBe("2025-01-02 03:04:05");
});

test("formatDateTime uses local time", () => {
    const timestamp = Date.UTC(2025, 11, 31, 23, 59, 59);
    const date = new Date(timestamp);

    expect(formatDateTime(timestamp)).toBe(
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
            date.getDate(),
        ).padStart(
            2,
            "0",
        )} ${String(date.getHours()).padStart(2, "0")}:${String(
            date.getMinutes(),
        ).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`,
    );
});
