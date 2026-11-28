import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import Button from "@/components/Button";
import { AppDialog } from "@/components/Dialog";
import Input from "@/components/Input";

import type { ReactNode } from "react";

import "./renderPrompt.css";

function mountDialog<T>(render: (finish: (value: T) => void) => ReactNode) {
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

export interface RenderPromptOptions {
    title: string;
    defaultValue?: string;
    okText?: string;
    cancelText?: string;
    password?: boolean;
}

export default function renderPrompt(
    options: RenderPromptOptions,
): Promise<string | undefined> {
    return mountDialog((finish) => (
        <PromptDialog options={options} onFinish={finish} />
    ));
}

function PromptDialog({
    options,
    onFinish,
}: {
    options: RenderPromptOptions;
    onFinish: (value?: string) => void;
}) {
    const [value, setValue] = useState(options.defaultValue ?? "");
    const inputRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        inputRef.current?.focus();
    }, []);
    const inputProps = {
        ref: inputRef,
        autoFocus: true,
        value,
        onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
            setValue(event.target.value),
        onPressEnter: () => onFinish(value),
    };
    return (
        <AppDialog
            open={true}
            title={options.title}
            initialFocus={() => inputRef.current}
            onCancel={() => onFinish()}
            footer={
                <>
                    <Button onClick={() => onFinish()}>
                        {options.cancelText ?? "Cancel"}
                    </Button>
                    <Button type="primary" onClick={() => onFinish(value)}>
                        {options.okText ?? "OK"}
                    </Button>
                </>
            }
        >
            {options.password ? (
                <Input.Password {...inputProps} />
            ) : (
                <Input {...inputProps} />
            )}
        </AppDialog>
    );
}

export interface RenderUrlPasswordPromptOptions {
    title: string;
    urlPlaceholder: string;
    passwordPlaceholder: string;
    okText?: string;
    cancelText?: string;
}

export function renderUrlPasswordPrompt(
    options: RenderUrlPasswordPromptOptions,
): Promise<{ url: string; password: string } | undefined> {
    return mountDialog((finish) => (
        <UrlPasswordPromptDialog options={options} onFinish={finish} />
    ));
}

function UrlPasswordPromptDialog({
    options,
    onFinish,
}: {
    options: RenderUrlPasswordPromptOptions;
    onFinish: (value?: { url: string; password: string }) => void;
}) {
    const [url, setUrl] = useState("");
    const [password, setPassword] = useState("");
    const urlRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        urlRef.current?.focus();
    }, []);
    const finish = () => onFinish({ url, password });
    return (
        <AppDialog
            open={true}
            title={options.title}
            initialFocus={() => urlRef.current}
            onCancel={() => onFinish()}
            footer={
                <>
                    <Button onClick={() => onFinish()}>
                        {options.cancelText ?? "Cancel"}
                    </Button>
                    <Button type="primary" onClick={finish}>
                        {options.okText ?? "OK"}
                    </Button>
                </>
            }
        >
            <div className="WebSSH-Stack WebSSH-Stack--vertical WebSSH-Stack--full">
                <Input
                    ref={urlRef}
                    autoFocus={true}
                    placeholder={options.urlPlaceholder}
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    onPressEnter={finish}
                />
                <Input.Password
                    placeholder={options.passwordPlaceholder}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    onPressEnter={finish}
                />
            </div>
        </AppDialog>
    );
}

export interface RenderImportOptions {
    import_settings: boolean;
    import_targets: boolean;
    import_favorites: boolean;
    import_port_forwards: boolean;
    target_conflict: "skip" | "overwrite";
}

export function renderImportOptionsPrompt(options: {
    title: string;
    settingsLabel: string;
    targetsLabel: string;
    favoritesLabel: string;
    portForwardsLabel: string;
    conflictLabel: string;
    skipLabel: string;
    overwriteLabel: string;
    okText?: string;
    cancelText?: string;
}): Promise<RenderImportOptions | undefined> {
    return mountDialog((finish) => (
        <ImportOptionsDialog options={options} onFinish={finish} />
    ));
}

function ImportOptionsDialog({
    options,
    onFinish,
}: {
    options: {
        title: string;
        settingsLabel: string;
        targetsLabel: string;
        favoritesLabel: string;
        portForwardsLabel: string;
        conflictLabel: string;
        skipLabel: string;
        overwriteLabel: string;
        okText?: string;
        cancelText?: string;
    };
    onFinish: (value?: RenderImportOptions) => void;
}) {
    const [value, setValue] = useState<RenderImportOptions>({
        import_settings: true,
        import_targets: true,
        import_favorites: true,
        import_port_forwards: true,
        target_conflict: "overwrite",
    });
    return (
        <AppDialog
            open={true}
            title={options.title}
            onCancel={() => onFinish()}
            footer={
                <>
                    <Button onClick={() => onFinish()}>
                        {options.cancelText ?? "Cancel"}
                    </Button>
                    <Button type="primary" onClick={() => onFinish(value)}>
                        {options.okText ?? "OK"}
                    </Button>
                </>
            }
        >
            <div className="WebSSH-Stack WebSSH-Stack--vertical WebSSH-ImportOptions">
                <label className="WebSSH-ImportOptionLabel">
                    <Checkbox
                        checked={value.import_settings}
                        onCheckedChange={(checked) =>
                            setValue((current) => ({
                                ...current,
                                import_settings: checked === true,
                            }))
                        }
                    >
                        <CheckboxIndicator>
                            <Check
                                aria-hidden="true"
                                size={12}
                                strokeWidth={3}
                            />
                        </CheckboxIndicator>
                    </Checkbox>
                    {options.settingsLabel}
                </label>
                <label className="WebSSH-ImportOptionLabel">
                    <Checkbox
                        checked={value.import_port_forwards}
                        onCheckedChange={(checked) =>
                            setValue((current) => ({
                                ...current,
                                import_port_forwards: checked === true,
                            }))
                        }
                    >
                        <CheckboxIndicator>
                            <Check
                                aria-hidden="true"
                                size={12}
                                strokeWidth={3}
                            />
                        </CheckboxIndicator>
                    </Checkbox>
                    {options.portForwardsLabel}
                </label>
                <label className="WebSSH-ImportOptionLabel">
                    <Checkbox
                        checked={value.import_targets}
                        onCheckedChange={(checked) =>
                            setValue((current) => ({
                                ...current,
                                import_targets: checked === true,
                            }))
                        }
                    >
                        <CheckboxIndicator>
                            <Check
                                aria-hidden="true"
                                size={12}
                                strokeWidth={3}
                            />
                        </CheckboxIndicator>
                    </Checkbox>
                    {options.targetsLabel}
                </label>
                <label className="WebSSH-ImportOptionLabel">
                    <Checkbox
                        checked={value.import_favorites}
                        onCheckedChange={(checked) =>
                            setValue((current) => ({
                                ...current,
                                import_favorites: checked === true,
                            }))
                        }
                    >
                        <CheckboxIndicator>
                            <Check
                                aria-hidden="true"
                                size={12}
                                strokeWidth={3}
                            />
                        </CheckboxIndicator>
                    </Checkbox>
                    {options.favoritesLabel}
                </label>
                <span>{options.conflictLabel}</span>
                <RadioGroup
                    value={value.target_conflict}
                    onValueChange={(next) => {
                        if (next === "skip" || next === "overwrite") {
                            setValue((current) => ({
                                ...current,
                                target_conflict: next,
                            }));
                        }
                    }}
                >
                    <div className="WebSSH-Stack WebSSH-Stack--vertical">
                        <label className="WebSSH-ImportOptionLabel">
                            <Radio value="skip">
                                <RadioIndicator />
                            </Radio>
                            {options.skipLabel}
                        </label>
                        <label className="WebSSH-ImportOptionLabel">
                            <Radio value="overwrite">
                                <RadioIndicator />
                            </Radio>
                            {options.overwriteLabel}
                        </label>
                    </div>
                </RadioGroup>
            </div>
        </AppDialog>
    );
}
