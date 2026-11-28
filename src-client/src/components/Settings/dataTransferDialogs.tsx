import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import Button from "@/components/Button";
import { AppDialog, mountDialog } from "@/components/Dialog";
import Input from "@/components/Input";

import "./dataTransferDialogs.css";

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
            className="WebSSH-UrlPasswordPromptDialog"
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

export interface RenderImportOptionsPromptOptions {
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
}

export function renderImportOptionsPrompt(
    options: RenderImportOptionsPromptOptions,
): Promise<RenderImportOptions | undefined> {
    return mountDialog((finish) => (
        <ImportOptionsDialog options={options} onFinish={finish} />
    ));
}

function ImportOptionsDialog({
    options,
    onFinish,
}: {
    options: RenderImportOptionsPromptOptions;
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
                <ImportOptionCheckbox
                    checked={value.import_settings}
                    label={options.settingsLabel}
                    onCheckedChange={(checked) =>
                        setValue((current) => ({
                            ...current,
                            import_settings: checked,
                        }))
                    }
                />
                <ImportOptionCheckbox
                    checked={value.import_port_forwards}
                    label={options.portForwardsLabel}
                    onCheckedChange={(checked) =>
                        setValue((current) => ({
                            ...current,
                            import_port_forwards: checked,
                        }))
                    }
                />
                <ImportOptionCheckbox
                    checked={value.import_targets}
                    label={options.targetsLabel}
                    onCheckedChange={(checked) =>
                        setValue((current) => ({
                            ...current,
                            import_targets: checked,
                        }))
                    }
                />
                <ImportOptionCheckbox
                    checked={value.import_favorites}
                    label={options.favoritesLabel}
                    onCheckedChange={(checked) =>
                        setValue((current) => ({
                            ...current,
                            import_favorites: checked,
                        }))
                    }
                />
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

function ImportOptionCheckbox({
    checked,
    label,
    onCheckedChange,
}: {
    checked: boolean;
    label: string;
    onCheckedChange: (checked: boolean) => void;
}) {
    return (
        <label className="WebSSH-ImportOptionLabel">
            <Checkbox
                checked={checked}
                onCheckedChange={(next) => onCheckedChange(next === true)}
            >
                <CheckboxIndicator>
                    <Check aria-hidden="true" size={12} strokeWidth={3} />
                </CheckboxIndicator>
            </Checkbox>
            {label}
        </label>
    );
}
