import {
    AppstoreOutlined,
    CloseOutlined,
    DesktopOutlined,
    EditOutlined,
    PlusOutlined,
} from "@ant-design/icons";
import {
    Columns2PlusLeft,
    Columns2PlusRight,
    Rows2PlusBottom,
    Rows2PlusTop,
} from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import Input from "@/components/Input";

import { getActiveView } from "./layout";
import TabPanes from "./TabPanes";
import getTabIcon from "./tabIcon";

import type { ReactNode } from "react";
import type { ITab, SplitPlacement } from "@/store";

interface ContentProps {
    activeTabKey: string;
    onAddTab: () => void;
    onSplitBeside: (placement: SplitPlacement) => void;
    onSplitGridView: () => void;
    onCloseSplitView: () => void;
    mountedTabKeys: ReadonlySet<string>;
    renameTab: (key: string, label: string) => void;
    tabs: ITab[];
}

const splitMenuItems: {
    placement: SplitPlacement;
    icon: ReactNode;
    labelKey: string;
}[] = [
    {
        placement: "left",
        icon: <Columns2PlusLeft aria-hidden="true" />,
        labelKey: "app_split_left",
    },
    {
        placement: "right",
        icon: <Columns2PlusRight aria-hidden="true" />,
        labelKey: "app_split_right",
    },
    {
        placement: "top",
        icon: <Rows2PlusTop aria-hidden="true" />,
        labelKey: "app_split_top",
    },
    {
        placement: "bottom",
        icon: <Rows2PlusBottom aria-hidden="true" />,
        labelKey: "app_split_bottom",
    },
];

const Content = memo(function Content({
    activeTabKey,
    onAddTab,
    onSplitBeside,
    onSplitGridView,
    onCloseSplitView,
    mountedTabKeys,
    renameTab,
    tabs,
}: ContentProps) {
    const { t } = useTranslation();
    const [splitMenuOpen, setSplitMenuOpen] = useState(false);
    const [editingTitleKey, setEditingTitleKey] = useState<string>();
    const [titleDraft, setTitleDraft] = useState("");
    const splitMenuRef = useRef<HTMLDivElement>(null);
    const splitMenuButtonRef = useRef<HTMLButtonElement>(null);
    const titleInputRef = useRef<HTMLInputElement>(null);
    const ignoreTitleBlurRef = useRef(false);
    const activeTab = tabs.find((tab) => tab.key === activeTabKey);
    const activeView = activeTab ? getActiveView(activeTab) : undefined;
    const activeTitle = activeView?.label ?? activeTab?.label ?? "";
    const activeTitleKey = activeView?.key ?? activeTab?.key;
    const editingTitle = editingTitleKey === activeTitleKey;

    useEffect(() => {
        if (!editingTitle) return;
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
    }, [editingTitle]);

    useEffect(() => {
        if (!splitMenuOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (!splitMenuRef.current?.contains(event.target as Node)) {
                setSplitMenuOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setSplitMenuOpen(false);
                splitMenuButtonRef.current?.focus();
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [splitMenuOpen]);

    const selectSplitView = (action: () => void) => {
        setSplitMenuOpen(false);
        action();
    };

    const startEditingTitle = () => {
        if (!activeTitleKey) return;
        ignoreTitleBlurRef.current = false;
        setTitleDraft(activeTitle);
        setEditingTitleKey(activeTitleKey);
    };

    const cancelEditingTitle = () => {
        ignoreTitleBlurRef.current = true;
        setEditingTitleKey(undefined);
        setTitleDraft("");
    };

    const commitTitle = () => {
        ignoreTitleBlurRef.current = true;
        const label = titleDraft.trim();
        if (activeTitleKey && label) renameTab(activeTitleKey, label);
        setEditingTitleKey(undefined);
        setTitleDraft("");
    };

    return (
        <section className="WebSSH-Home-Content">
            <header className="WebSSH-Home-ContentHeader">
                <div className="WebSSH-Home-ContentHeading">
                    {activeTab ? (
                        <>
                            <span className="WebSSH-Home-ContentIcon">
                                {getTabIcon(
                                    activeView?.path ?? activeTab.path ?? "/",
                                )}
                            </span>
                            {editingTitle ? (
                                <Input
                                    ref={titleInputRef}
                                    aria-label={t("app_tab_rename")}
                                    className="WebSSH-Home-ContentTitleInput"
                                    size="small"
                                    value={titleDraft}
                                    onChange={(event) =>
                                        setTitleDraft(event.target.value)
                                    }
                                    onBlur={() => {
                                        if (ignoreTitleBlurRef.current) {
                                            ignoreTitleBlurRef.current = false;
                                            return;
                                        }
                                        commitTitle();
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            return;
                                        }
                                        if (event.key === "Escape") {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            cancelEditingTitle();
                                        }
                                    }}
                                    onPressEnter={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        commitTitle();
                                    }}
                                />
                            ) : (
                                <button
                                    type="button"
                                    className="WebSSH-Home-ContentTitle"
                                    title={t("app_tab_rename")}
                                    onDoubleClick={startEditingTitle}
                                >
                                    {activeTitle}
                                </button>
                            )}
                            {!editingTitle && (
                                <button
                                    type="button"
                                    className="WebSSH-Home-ContentEditButton"
                                    aria-label={t("app_tab_rename")}
                                    title={t("app_tab_rename")}
                                    onClick={startEditingTitle}
                                >
                                    <EditOutlined aria-hidden="true" />
                                </button>
                            )}
                        </>
                    ) : (
                        <span className="WebSSH-Home-ContentTitle">
                            {t("app_tab_new")}
                        </span>
                    )}
                </div>
                <div className="WebSSH-Home-SplitActions">
                    <div className="WebSSH-Home-SplitMenu" ref={splitMenuRef}>
                        <button
                            ref={splitMenuButtonRef}
                            type="button"
                            className="WebSSH-Home-SplitButton"
                            aria-label={t("app_split_view")}
                            aria-expanded={splitMenuOpen}
                            aria-haspopup="menu"
                            title={t("app_split_view")}
                            onClick={() => setSplitMenuOpen((open) => !open)}
                        >
                            <Columns2PlusRight aria-hidden="true" />
                        </button>
                        {splitMenuOpen ? (
                            <div
                                className="WebSSH-Home-SplitMenuPopup"
                                role="menu"
                            >
                                {splitMenuItems.map((item) => (
                                    <button
                                        key={item.placement}
                                        type="button"
                                        role="menuitem"
                                        onClick={() =>
                                            selectSplitView(() =>
                                                onSplitBeside(item.placement),
                                            )
                                        }
                                    >
                                        {item.icon}
                                        {t(item.labelKey)}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                        selectSplitView(onSplitGridView)
                                    }
                                >
                                    <AppstoreOutlined aria-hidden="true" />
                                    {t("app_split_grid")}
                                </button>
                            </div>
                        ) : null}
                    </div>
                    {activeTab?.child1 || activeTab?.child2 ? (
                        <button
                            type="button"
                            className="WebSSH-Home-SplitButton"
                            aria-label={t("app_split_close")}
                            title={t("app_split_close")}
                            onClick={onCloseSplitView}
                        >
                            <CloseOutlined aria-hidden="true" />
                        </button>
                    ) : null}
                </div>
            </header>
            <div className="WebSSH-Home-Panes">
                <TabPanes
                    activeTabKey={activeTabKey}
                    mountedTabKeys={mountedTabKeys}
                    tabs={tabs}
                />
                {tabs.length === 0 && (
                    <div className="WebSSH-Home-Empty">
                        <DesktopOutlined aria-hidden="true" />
                        <span>{t("app_tab_new")}</span>
                        <button type="button" onClick={onAddTab}>
                            <PlusOutlined aria-hidden="true" />
                            {t("app_tab_new")}
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
});

export default Content;
