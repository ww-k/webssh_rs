import {
    CheckOutlined,
    CopyOutlined,
    ThunderboltOutlined,
} from "@ant-design/icons";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/Button";
import { Dialog, mountDialog } from "@/components/Dialog";
import Switch from "@/components/Switch";
import Tooltip from "@/components/Tooltip";
import {
    getOsc7InjectionOverride,
    setOsc7InjectionOverride,
} from "@/services/sshTerminal";

// Mirrors the PROMPT_COMMAND hook the server injects when the per-target or
// global switch is on, minus the parts that only make sense for a one-off
// injection (stty echo, history -d). The guard keeps a second source of the
// file from appending the hook twice.
export const TERMINAL_OSC7_SNIPPET =
    // biome-ignore lint/suspicious/noTemplateCurlyInString: Literal shell syntax shown to the user.
    'if [ -n "$BASH_VERSION" ]; then __webssh_prompt_command() { printf \'\\033]7;file://webssh%s\\007\' "$PWD"; }; case ";${PROMPT_COMMAND-};" in *";"*__webssh_prompt_command";"*) ;; *) case "${PROMPT_COMMAND-}" in *\';\') PROMPT_COMMAND="$PROMPT_COMMAND __webssh_prompt_command" ;; \'\') PROMPT_COMMAND=__webssh_prompt_command ;; *) PROMPT_COMMAND="$PROMPT_COMMAND; __webssh_prompt_command" ;; esac ;; esac; fi';

export type TerminalCwdGuideResult = { action: "dismissed" | "injected" };

export function renderTerminalCwdGuide(options: {
    title: string;
    targetId: number;
    /** Sends the snippet into the live terminal. */
    onInject?: (snippet: string) => void;
}): Promise<TerminalCwdGuideResult> {
    return mountDialog((finish) => (
        <TerminalCwdGuideDialog options={options} onFinish={finish} />
    ));
}

function TerminalCwdGuideDialog({
    options,
    onFinish,
}: {
    options: {
        title: string;
        targetId: number;
        onInject?: (snippet: string) => void;
    };
    onFinish: (value: TerminalCwdGuideResult) => void;
}) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const copiedTimerRef = useRef<number | null>(null);

    // Per-target switch. `null` inherits the global default, which is off
    // unless the user turned it on, so it is presented as unchecked and saved
    // as an explicit value on first toggle.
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

    useEffect(() => {
        return () => {
            if (copiedTimerRef.current)
                window.clearTimeout(copiedTimerRef.current);
        };
    }, []);

    const copySnippet = async () => {
        try {
            await navigator.clipboard.writeText(TERMINAL_OSC7_SNIPPET);
            setCopied(true);
            if (copiedTimerRef.current)
                window.clearTimeout(copiedTimerRef.current);
            copiedTimerRef.current = window.setTimeout(
                () => setCopied(false),
                1500,
            );
        } catch {
            setCopied(false);
        }
    };

    const toggleInjection = async (enabled: boolean) => {
        setInjectionEnabled(enabled);
        setInjectionSaving(true);
        try {
            await setOsc7InjectionOverride(options.targetId, enabled);
        } catch {
            setInjectionEnabled(!enabled);
        } finally {
            setInjectionSaving(false);
        }
    };

    const injectNow = () => {
        options.onInject?.(`${TERMINAL_OSC7_SNIPPET}\n`);
        onFinish({ action: "injected" });
    };

    return (
        <Dialog
            open={true}
            title={options.title}
            onCancel={() => onFinish({ action: "dismissed" })}
            footer={
                <>
                    <Button onClick={() => onFinish({ action: "dismissed" })}>
                        {t("app_btn_close")}
                    </Button>
                    <Button
                        disabled={!options.onInject}
                        icon={<ThunderboltOutlined />}
                        type="primary"
                        onClick={injectNow}
                    >
                        {t("terminal_cwd_guide_inject_now")}
                    </Button>
                </>
            }
        >
            <div className="WebSSH-Stack WebSSH-Stack--vertical terminalCwdGuide">
                <span>{t("terminal_cwd_guide_description")}</span>
                <div className="terminalCwdGuideSnippetWrap">
                    <code className="terminalCwdGuideSnippet">
                        {TERMINAL_OSC7_SNIPPET}
                    </code>
                    <Tooltip
                        title={
                            copied
                                ? t("terminal_cwd_guide_copied")
                                : t("files_menu_copy")
                        }
                    >
                        <Button
                            aria-label={t("files_menu_copy")}
                            className="terminalCwdGuideCopy"
                            data-copied={copied || undefined}
                            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                            size="small"
                            type="text"
                            onClick={() => void copySnippet()}
                        />
                    </Tooltip>
                </div>
                <div className="terminalCwdGuideSwitch">
                    <div className="WebSSH-Stack WebSSH-Stack--vertical">
                        <span>{t("settings_ssh_terminal_osc7_injection")}</span>
                        <span className="terminalCwdGuideHint">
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
