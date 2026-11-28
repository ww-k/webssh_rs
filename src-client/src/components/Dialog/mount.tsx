import { createRoot } from "react-dom/client";

import type { ReactNode } from "react";

export function mountDialog<T>(
    render: (finish: (value: T) => void) => ReactNode,
): Promise<T> {
    return new Promise<T>((resolve) => {
        const div = document.createElement("div");
        (document.getElementById("root") ?? document.body).appendChild(div);
        const root = createRoot(div);
        let settled = false;
        const finish = (value: T) => {
            if (settled) return;
            settled = true;
            resolve(value);
            root.unmount();
            div.remove();
        };
        root.render(render(finish));
    });
}
