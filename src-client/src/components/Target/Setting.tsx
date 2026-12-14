import { toast } from "@ui-sdk/react/toast";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/Button";
import { Dialog, mountDialog } from "@/components/Dialog";
import Switch from "@/components/Switch";
import {
    getOsc7InjectionOverride,
    setOsc7InjectionOverride,
} from "@/services/sshTerminal";

import "./Setting.css";

export type TargetSettingsResult = { action: "dismissed" };

export function renderTargetSettings(options: {
    targetId: number;
    targetName: string;
}): Promise<TargetSettingsResult> {
    return mountDialog((finish) => (
        <TargetSettingsDialog options={options} onFinish={finish} />
    ));
}

function TargetSettingsDialog({
    options,
    onFinish,
}: {
    options: { targetId: number; targetName: string };
    onFinish: (value: TargetSettingsResult) => void;
}) {
    const { t } = useTranslation();
    // `null` inherits the global default, which is presented the same way as
    // the terminal cwd guide: unchecked until the user toggles it explicitly.
    const [injectionEnabled, setInjectionEnabled] = useState(false);
    const [injectionLoading, setInjectionLoading] = useState(true);
    const [injectionSaving, setInjectionSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        getOsc7InjectionOverride(options.targetId)
            .then((result) => {
                if (!cancelled) setInjectionEnabled(result.enabled === true);
            })
            .catch(() => undefined)
            .finally(() => {
                if (!cancelled) setInjectionLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [options.targetId]);

    const toggleInjection = async (enabled: boolean) => {
        setInjectionEnabled(enabled);
        setInjectionSaving(true);
        try {
            await setOsc7InjectionOverride(options.targetId, enabled);
        } catch {
            setInjectionEnabled(!enabled);
            toast.error(t("target_settings_save_failed"));
        } finally {
            setInjectionSaving(false);
        }
    };

    return (
        <Dialog
            open={true}
            title={`${t("target_settings")} - ${options.targetName}`}
            onCancel={() => onFinish({ action: "dismissed" })}
            footer={
                <Button onClick={() => onFinish({ action: "dismissed" })}>
                    {t("app_btn_close")}
                </Button>
            }
        >
            <div className="WebSSH-Stack WebSSH-Stack--vertical targetSettings">
                <div className="targetSettingsSwitch">
                    <div className="WebSSH-Stack WebSSH-Stack--vertical">
                        <span>{t("settings_ssh_terminal_osc7_injection")}</span>
                        <span className="targetSettingsHint">
                            {t("terminal_cwd_guide_inject_help")}
                        </span>
                    </div>
                    <Switch
                        aria-label={t("settings_ssh_terminal_osc7_injection")}
                        checked={injectionEnabled}
                        loading={injectionLoading || injectionSaving}
                        onCheckedChange={(next) => void toggleInjection(next)}
                    />
                </div>
            </div>
        </Dialog>
    );
}
