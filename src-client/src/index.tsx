import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./i18n";
import "./services/apiError";

import App from "./App";
import useAppStore from "./store";

if (
    process.env.NODE_ENV === "development" ||
    process.env.WEBSSH_RS_MOCK === "true"
) {
    (
        window as unknown as { __websshStore?: typeof useAppStore }
    ).__websshStore = useAppStore;
}

const rootEl = document.getElementById("root");
if (rootEl) {
    const root = createRoot(rootEl);
    const renderApp = () => {
        root.render(
            <StrictMode>
                <App />
            </StrictMode>,
        );
    };

    void useAppStore.getState().loadPreferences().then(renderApp, renderApp);
}
