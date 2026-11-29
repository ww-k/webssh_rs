import { toast } from "@ui-sdk/react/toast";
import { Check, Info, Moon, Plus, Search, Sparkles, Sun } from "lucide-react";
import { useState } from "react";

import Autocomplete from "@/components/Autocomplete";
import Button from "@/components/Button";
import ColorPicker from "@/components/ColorPicker";
import { Dialog, DialogAction } from "@/components/Dialog";
import Empty from "@/components/Empty";
import Input from "@/components/Input";
import Loading from "@/components/Loading";
import NumberInput from "@/components/NumberInput";
import Popconfirm from "@/components/Popconfirm";
import Progress from "@/components/Progress";
import Segmented from "@/components/Segmented";
import Select from "@/components/Select";
import Switch from "@/components/Switch";
import Tooltip from "@/components/Tooltip";
import { TypographyText } from "@/components/Typography";

import type { ResolvedTheme } from "@/store";

import DataTableDemo from "./DataTableDemo";
import "./index.css";

const selectOptions = [
    { label: "Development", value: "development" },
    { label: "Staging", value: "staging" },
    { label: "Production", value: "production" },
    { label: "Unavailable", value: "unavailable", disabled: true },
];

type UiComponentShowcaseProps = {
    theme: ResolvedTheme;
    onThemeChange: (theme: ResolvedTheme) => void;
};

export default function UiComponentShowcase({
    theme,
    onThemeChange,
}: UiComponentShowcaseProps) {
    const [activeTab, setActiveTab] = useState<"components" | "data-table">(
        "components",
    );
    const [inputValue, setInputValue] = useState("workspace");
    const [directory, setDirectory] = useState("workspace");
    const [password, setPassword] = useState("ssh-secret");
    const [environment, setEnvironment] = useState<string | null>("staging");
    const [port, setPort] = useState<number | null>(2222);
    const [accentColor, setAccentColor] = useState("#1677ff");
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [showEmptyState, setShowEmptyState] = useState(true);
    const [progress, setProgress] = useState(68);
    const [density, setDensity] = useState("comfortable");
    const [loading, setLoading] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [profileDeleted, setProfileDeleted] = useState(false);

    const showToast = (type: "success" | "info" | "warning" | "error") => {
        const messages = {
            success: "Connection profile saved",
            info: "A new session is ready",
            warning: "The session expires soon",
            error: "Could not connect to the server",
        };
        toast[type](messages[type]);
    };

    return (
        <main
            className={`UiComponentShowcase${activeTab === "data-table" ? " is-data-table-active" : ""}`}
        >
            <div
                className="UiComponentShowcaseTabs"
                role="tablist"
                aria-label="Component demos"
            >
                <button
                    id="components-tab"
                    className={`UiComponentShowcaseTab${activeTab === "components" ? " is-active" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "components"}
                    aria-controls="components-panel"
                    onClick={() => setActiveTab("components")}
                >
                    UI components
                </button>
                <button
                    id="data-table-tab"
                    className={`UiComponentShowcaseTab${activeTab === "data-table" ? " is-active" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "data-table"}
                    aria-controls="data-table-panel"
                    onClick={() => setActiveTab("data-table")}
                >
                    DataTableDemo
                </button>
                <div className="UiComponentShowcaseTabActions">
                    <Button
                        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                        aria-pressed={theme === "dark"}
                        icon={
                            theme === "dark" ? (
                                <Sun aria-hidden="true" size={15} />
                            ) : (
                                <Moon aria-hidden="true" size={15} />
                            )
                        }
                        size="small"
                        onClick={() =>
                            onThemeChange(theme === "dark" ? "light" : "dark")
                        }
                    >
                        {theme === "dark" ? "Light theme" : "Dark theme"}
                    </Button>
                </div>
            </div>

            <div
                id="components-panel"
                className="UiComponentShowcaseGrid"
                role="tabpanel"
                aria-labelledby="components-tab"
            >
                <section className="UiComponentCard UiComponentCardWide">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                01 / Actions
                            </p>
                            <h2>Button</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Button
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Consistent action hierarchy with loading, danger,
                        icon-only, and block states.
                    </p>
                    <div className="UiComponentExampleStack">
                        <div className="UiComponentExampleRow UiComponentButtonRow">
                            <Button type="primary" icon={<Plus size={16} />}>
                                New connection
                            </Button>
                            <Button>Secondary</Button>
                            <Button type="dashed">Dashed</Button>
                            <Button type="text">Text action</Button>
                            <Button type="link">Link action</Button>
                        </div>
                        <div className="UiComponentExampleRow UiComponentButtonRow">
                            <Button type="primary" danger>
                                Delete target
                            </Button>
                            <Button loading type="primary">
                                Saving
                            </Button>
                            <Button disabled>Disabled</Button>
                            <Tooltip title="Refresh connection list">
                                <Button
                                    aria-label="Refresh connection list"
                                    icon={<Sparkles size={16} />}
                                />
                            </Tooltip>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">02 / Forms</p>
                            <h2>Input</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Input
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Text, password, textarea, prefix, suffix, and clearable
                        input variants.
                    </p>
                    <div className="UiComponentFormStack">
                        <label>
                            <span>Search workspace</span>
                            <Input
                                allowClear
                                prefix={<Search size={15} />}
                                value={inputValue}
                                onChange={(event) =>
                                    setInputValue(event.target.value)
                                }
                                placeholder="Type a workspace name"
                            />
                        </label>
                        <label>
                            <span>Passphrase</span>
                            <Input.Password
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                placeholder="Enter passphrase"
                            />
                        </label>
                        <label>
                            <span>Notes</span>
                            <Input.TextArea
                                defaultValue="Keep this host available for the team."
                                rows={2}
                            />
                        </label>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">03 / Forms</p>
                            <h2>Select</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Select
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Keyboard-friendly selection with search, clear,
                        disabled, and empty states.
                    </p>
                    <div className="UiComponentFormStack">
                        <label>
                            <span>Environment</span>
                            <Select
                                aria-label="Environment"
                                allowClear
                                showSearch
                                options={selectOptions}
                                value={environment}
                                onChange={setEnvironment}
                                placeholder="Choose an environment"
                            />
                        </label>
                        <div className="UiComponentValuePreview">
                            <span>Selected value</span>
                            <strong>{environment ?? "None"}</strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                04 / Feedback
                            </p>
                            <h2>Tooltip & Toast</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Tooltip
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Compact guidance for controls and global status messages
                        through the shared overlay host.
                    </p>
                    <div className="UiComponentExampleStack">
                        <div className="UiComponentExampleRow">
                            <Tooltip title="The connection stays open while this is enabled">
                                <Button icon={<Info size={16} />}>
                                    Hover for details
                                </Button>
                            </Tooltip>
                        </div>
                        <div className="UiComponentToastGrid">
                            <Button
                                size="small"
                                onClick={() => showToast("success")}
                            >
                                Success
                            </Button>
                            <Button
                                size="small"
                                onClick={() => showToast("info")}
                            >
                                Info
                            </Button>
                            <Button
                                size="small"
                                onClick={() => showToast("warning")}
                            >
                                Warning
                            </Button>
                            <Button
                                size="small"
                                danger
                                onClick={() => showToast("error")}
                            >
                                Error
                            </Button>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard UiComponentCardWide">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                05 / Feedback
                            </p>
                            <h2>Progress & Loading</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Progress · Loading
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Show long-running transfer work with status colors and
                        an indeterminate loading state.
                    </p>
                    <div className="UiComponentProgressLayout">
                        <div className="UiComponentProgressMain">
                            <div className="UiComponentProgressLabel">
                                <span>Uploading terminal logs</span>
                                <strong>{progress}%</strong>
                            </div>
                            <Progress value={progress} status="active" />
                            <input
                                aria-label="Progress value"
                                className="UiComponentRange"
                                type="range"
                                min="0"
                                max="100"
                                value={progress}
                                onChange={(event) =>
                                    setProgress(Number(event.target.value))
                                }
                            />
                            <div className="UiComponentProgressVariants">
                                <div>
                                    <span>Success</span>
                                    <Progress
                                        value={100}
                                        status="success"
                                        size="small"
                                    />
                                </div>
                                <div>
                                    <span>Exception</span>
                                    <Progress
                                        value={42}
                                        status="exception"
                                        size="small"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="UiComponentLoadingDemo">
                            <Loading
                                spinning={loading}
                                tip={loading ? "Connecting" : undefined}
                            />
                            <Button
                                type={loading ? "default" : "primary"}
                                onClick={() => setLoading((value) => !value)}
                            >
                                {loading ? "Stop loading" : "Start loading"}
                            </Button>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                06 / Overlays
                            </p>
                            <h2>Dialog</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Dialog
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Focus-managed modal content with a reusable footer and
                        close action.
                    </p>
                    <div className="UiComponentDialogPreview">
                        <div className="UiComponentDialogIcon">
                            <Check size={18} />
                        </div>
                        <div>
                            <strong>Connection details</strong>
                            <span>
                                Review a host before opening a terminal.
                            </span>
                        </div>
                    </div>
                    <Button type="primary" onClick={() => setDialogOpen(true)}>
                        Open dialog
                    </Button>
                    <Dialog
                        open={dialogOpen}
                        title="Open terminal session"
                        onCancel={() => setDialogOpen(false)}
                        footer={
                            <>
                                <DialogAction
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancel
                                </DialogAction>
                                <DialogAction
                                    primary
                                    onClick={() => {
                                        setDialogOpen(false);
                                        toast.success(
                                            "Terminal session opened",
                                        );
                                    }}
                                >
                                    Continue
                                </DialogAction>
                            </>
                        }
                    >
                        <p className="UiComponentDialogBodyText">
                            You are about to connect to{" "}
                            <strong>staging-web-01</strong>. The current profile
                            uses the selected environment and saved passphrase.
                        </p>
                    </Dialog>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                07 / Overlays
                            </p>
                            <h2>Popconfirm</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Popconfirm
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Keep destructive actions lightweight with an anchored
                        confirmation and an explicit cancel path.
                    </p>
                    <div className="UiComponentExampleStack">
                        <div className="UiComponentExampleRow">
                            <Popconfirm
                                title="Delete this connection profile?"
                                description="This removes the saved profile from the workspace."
                                okText="Delete"
                                cancelText="Keep it"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => {
                                    setProfileDeleted(true);
                                    toast.success("Connection profile deleted");
                                }}
                            >
                                <Button danger disabled={profileDeleted}>
                                    Delete profile
                                </Button>
                            </Popconfirm>
                            {profileDeleted ? (
                                <Button
                                    type="link"
                                    onClick={() => setProfileDeleted(false)}
                                >
                                    Restore profile
                                </Button>
                            ) : null}
                        </div>
                        <div className="UiComponentValuePreview">
                            <span>Profile state</span>
                            <strong>
                                {profileDeleted ? "Deleted" : "Saved"}
                            </strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                08 / Controls
                            </p>
                            <h2>Segmented</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Segmented
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Compact single-choice controls with icons, keyboard
                        navigation, and a moving selection indicator.
                    </p>
                    <div className="UiComponentExampleStack">
                        <Segmented
                            aria-label="Workspace density"
                            options={[
                                {
                                    value: "comfortable",
                                    label: "Comfortable",
                                    icon: <Sun aria-hidden="true" size={14} />,
                                },
                                {
                                    value: "compact",
                                    label: "Compact",
                                    icon: <Moon aria-hidden="true" size={14} />,
                                },
                                {
                                    value: "automatic",
                                    label: "Automatic",
                                    disabled: true,
                                },
                            ]}
                            value={density}
                            onChange={setDensity}
                        />
                        <div className="UiComponentValuePreview">
                            <span>Selected density</span>
                            <strong>{density}</strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">09 / Forms</p>
                            <h2>Autocomplete</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Autocomplete
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Suggest existing workspace directories while keeping the
                        field editable and clearable.
                    </p>
                    <div className="UiComponentFormStack">
                        <label>
                            <span>Workspace directory</span>
                            <Autocomplete
                                allowClear
                                options={[
                                    { label: "workspace", value: "workspace" },
                                    { label: "staging", value: "staging" },
                                    {
                                        label: "production",
                                        value: "production",
                                    },
                                    { label: "archive", value: "archive" },
                                ]}
                                value={directory}
                                onChange={setDirectory}
                                placeholder="Choose a directory"
                            />
                        </label>
                        <div className="UiComponentValuePreview">
                            <span>Current value</span>
                            <strong>{directory || "None"}</strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">10 / Forms</p>
                            <h2>NumberInput</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/NumberInput
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Edit bounded numeric values with keyboard input and
                        compact increment controls.
                    </p>
                    <div className="UiComponentFormStack">
                        <label>
                            <span>SSH port</span>
                            <NumberInput
                                aria-label="SSH port"
                                min={1}
                                max={65535}
                                value={port}
                                onChange={setPort}
                                placeholder="22"
                            />
                        </label>
                        <div className="UiComponentValuePreview">
                            <span>Port to connect</span>
                            <strong>{port ?? "None"}</strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                11 / Controls
                            </p>
                            <h2>Switch</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Switch
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Toggle a persistent preference with checked, disabled,
                        and loading states.
                    </p>
                    <div className="UiComponentSwitchDemo">
                        <div className="UiComponentSwitchRow">
                            <div>
                                <strong>Connection notifications</strong>
                                <span>
                                    Show a toast when a session is ready.
                                </span>
                            </div>
                            <Switch
                                aria-label="Connection notifications"
                                checked={notificationsEnabled}
                                onCheckedChange={setNotificationsEnabled}
                            />
                        </div>
                        <div className="UiComponentExampleRow">
                            <Switch
                                aria-label="Loading switch"
                                loading
                                checked
                            />
                            <span className="UiComponentHint">
                                Saving preference
                            </span>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                12 / Appearance
                            </p>
                            <h2>ColorPicker</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/ColorPicker
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Pick a theme color with a visual swatch, hue slider, and
                        editable hexadecimal value.
                    </p>
                    <div className="UiComponentColorDemo">
                        <ColorPicker
                            aria-label="Accent color"
                            showText
                            value={accentColor}
                            onChange={setAccentColor}
                        />
                        <div className="UiComponentValuePreview">
                            <span>Accent color</span>
                            <strong>{accentColor}</strong>
                        </div>
                    </div>
                </section>

                <section className="UiComponentCard">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                13 / Feedback
                            </p>
                            <h2>Empty</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Empty
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Give an empty collection a clear, quiet explanation
                        without introducing another panel.
                    </p>
                    <div className="UiComponentEmptyDemo">
                        {showEmptyState ? (
                            <Empty description="No saved sessions" />
                        ) : (
                            <span className="UiComponentHint">
                                Session list has content
                            </span>
                        )}
                    </div>
                    <Button
                        size="small"
                        onClick={() => setShowEmptyState((value) => !value)}
                    >
                        {showEmptyState
                            ? "Show populated state"
                            : "Show empty state"}
                    </Button>
                </section>

                <section className="UiComponentCard UiComponentCardWide">
                    <div className="UiComponentCardHeading">
                        <div>
                            <p className="UiComponentCardKicker">
                                14 / Content
                            </p>
                            <h2>Typography</h2>
                        </div>
                        <span className="UiComponentCardSource">
                            components/Typography
                        </span>
                    </div>
                    <p className="UiComponentCardDescription">
                        Keep supporting text consistent with code styling,
                        truncation, and one-click copy actions.
                    </p>
                    <div className="UiComponentTypographyDemo">
                        <div>
                            <TypographyText copyable={{}}>
                                Connected to staging-web-01
                            </TypographyText>
                        </div>
                        <div>
                            <TypographyText code copyable={{}}>
                                ssh staging-web-01 -p 2222
                            </TypographyText>
                        </div>
                        <div className="UiComponentTypographyEllipsis">
                            <TypographyText
                                ellipsis={{ tooltip: "Full host fingerprint" }}
                                copyable={{
                                    text: "SHA256:4V9j8ZqK2wX7hP0mY6sT3cL1nR5dF8gB",
                                }}
                            >
                                SHA256:4V9j8ZqK2wX7hP0mY6sT3cL1nR5dF8gB
                            </TypographyText>
                        </div>
                    </div>
                </section>
            </div>
            {activeTab === "data-table" && (
                <div
                    id="data-table-panel"
                    className="UiComponentShowcaseDataTablePanel"
                    role="tabpanel"
                    aria-labelledby="data-table-tab"
                >
                    <DataTableDemo />
                </div>
            )}
        </main>
    );
}
