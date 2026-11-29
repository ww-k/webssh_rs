import { InfoCircleOutlined } from "@ant-design/icons";
import { useForm, useSelector } from "@tanstack/react-form";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import "./Editor.css";

import { getTargetList, postTargetAdd, postTargetUpdate } from "@/api";
import Autocomplete from "@/components/Autocomplete";
import Button from "@/components/Button";
import { AppDialog } from "@/components/Dialog";
import FieldContainer from "@/components/FieldContainer";
import Input from "@/components/Input";
import NumberInput from "@/components/NumberInput";
import Select from "@/components/Select";
import Tooltip from "@/components/Tooltip";
import { validateCertContent } from "@/helpers/validateCertContent";

import InputTextFromFile from "../InputTextFromFile";

import type { ITarget } from "@/api";

type TargetFormValues = Omit<ITarget, "id"> & { id?: number };

const DEFAULT_TARGET_FORM_VALUES: TargetFormValues = {
    method: 1,
    host: "",
    user: "",
};

export default function TargetEditor({
    data,
    open,
    onOk,
    onCancel,
}: {
    data?: ITarget;
    open?: boolean;
    onOk?: () => void;
    onCancel?: () => void;
}) {
    const { t } = useTranslation();

    const form = useForm<
        TargetFormValues,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
    >({
        defaultValues: DEFAULT_TARGET_FORM_VALUES,
        onSubmit: async ({ value }) => {
            if (data) {
                await postTargetUpdate(value as ITarget);
            } else {
                await postTargetAdd(value as Omit<ITarget, "id">);
            }
            onOk?.();
        },
    });
    const method = useSelector(form.store, (state) => state.values.method);
    const key = useSelector(form.store, (state) => state.values.key);
    const keyResult = validateCertContent(typeof key === "string" ? key : "");
    const showPassword = method === 1 || (method === 2 && keyResult === 2);
    const [targets, setTargets] = useState<ITarget[]>([]);
    const directoryOptions = [
        ...new Set(
            targets
                .map((target) => target.directory?.trim())
                .filter((directory): directory is string => Boolean(directory)),
        ),
    ]
        .sort((left, right) => left.localeCompare(right))
        .map((directory) => ({ label: directory, value: directory }));

    useEffect(() => {
        if (open) {
            getTargetList()
                .then(setTargets)
                .catch(() => setTargets([]));
        }
        form.reset();
        if (open && data) {
            form.reset(data, { keepDefaultValues: true });
        }
    }, [data, open, form]);

    useEffect(() => {
        if (method === 2 && !showPassword) {
            form.setFieldValue("password", undefined);
        }
    }, [form, method, showPassword]);

    return (
        <AppDialog
            title={data ? t("target_edit") : t("target_new")}
            width={724}
            open={Boolean(open)}
            onCancel={onCancel}
        >
            <form
                autoComplete="off"
                className="targetEditorForm"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.handleSubmit();
                }}
            >
                <form.Field name="id">
                    {(field) => (
                        <input
                            hidden
                            value={field.state.value ?? ""}
                            readOnly
                        />
                    )}
                </form.Field>
                <form.Field name="name">
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            errors={field.state.meta.errors}
                            label={t("target_name")}
                        >
                            <Input
                                value={field.state.value ?? ""}
                                onChange={(event) =>
                                    field.handleChange(event.target.value)
                                }
                                placeholder={t("target_name_placeholder")}
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field name="directory">
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            errors={field.state.meta.errors}
                            label={t("target_directory")}
                        >
                            <Autocomplete
                                allowClear
                                options={directoryOptions}
                                value={field.state.value ?? ""}
                                onChange={field.handleChange}
                                placeholder={t("target_directory_placeholder")}
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field
                    name="method"
                    validators={{
                        onChange: ({ value }) =>
                            value ? undefined : t("form_field_required"),
                    }}
                >
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            required
                            errors={field.state.meta.errors}
                            label={t("target_method")}
                        >
                            <Select
                                aria-label={t("target_method")}
                                options={[
                                    { label: "Password", value: 1 },
                                    { label: "Private key", value: 2 },
                                ]}
                                value={field.state.value ?? null}
                                onChange={(value) =>
                                    field.handleChange(value ?? 1)
                                }
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field
                    name="host"
                    validators={{
                        onChange: ({ value }) =>
                            value?.trim()
                                ? undefined
                                : t("form_field_required"),
                    }}
                >
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            required
                            errors={field.state.meta.errors}
                            label={t("target_host")}
                        >
                            <Input
                                value={field.state.value ?? ""}
                                onChange={(event) =>
                                    field.handleChange(event.target.value)
                                }
                                placeholder="Host"
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field name="port">
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            errors={field.state.meta.errors}
                            label={t("target_port")}
                        >
                            <NumberInput
                                min={1}
                                max={65535}
                                placeholder="22"
                                value={field.state.value ?? null}
                                onChange={(value) =>
                                    field.handleChange(value ?? undefined)
                                }
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field
                    name="user"
                    validators={{
                        onChange: ({ value }) =>
                            value?.trim()
                                ? undefined
                                : t("form_field_required"),
                    }}
                >
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            required
                            errors={field.state.meta.errors}
                            label={t("target_user")}
                        >
                            <Input
                                autoComplete="new-password"
                                value={field.state.value ?? ""}
                                onChange={(event) =>
                                    field.handleChange(event.target.value)
                                }
                                placeholder="Username"
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field
                    name="key"
                    validators={{
                        onChangeListenTo: ["method"],
                        onChange: ({ value }) => {
                            if (method === 2 && !value)
                                return t("form_field_required");
                            if (!value) return undefined;
                            if (typeof value !== "string") return String(value);
                            return validateCertContent(value) === 0
                                ? "Invalid private key"
                                : undefined;
                        },
                    }}
                >
                    {(field) => (
                        <FieldContainer
                            hidden={method === 1}
                            className="targetEditorField"
                            required={method === 2}
                            errors={field.state.meta.errors}
                            label={
                                <span>
                                    {t("target_private_key")}{" "}
                                    <Tooltip
                                        title={t("target_private_key_tooltip")}
                                    >
                                        <InfoCircleOutlined />
                                    </Tooltip>
                                </span>
                            }
                        >
                            <InputTextFromFile
                                maxFileSize={16384}
                                value={
                                    typeof field.state.value === "string"
                                        ? field.state.value
                                        : undefined
                                }
                                onChange={field.handleChange}
                                onReadFileFail={(err) =>
                                    field.handleChange(err.message)
                                }
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field
                    name="password"
                    validators={{
                        onChangeListenTo: ["method", "key"],
                        onChange: ({ value }) =>
                            showPassword && !value
                                ? t("form_field_required")
                                : undefined,
                    }}
                >
                    {(field) => (
                        <FieldContainer
                            hidden={!showPassword}
                            className="targetEditorField"
                            required={showPassword}
                            errors={field.state.meta.errors}
                            label={t("target_password")}
                        >
                            <Input.Password
                                autoComplete="new-password"
                                value={field.state.value ?? ""}
                                onChange={(event) =>
                                    field.handleChange(event.target.value)
                                }
                                placeholder={t("target_password")}
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field name="jump_host_id">
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            errors={field.state.meta.errors}
                            label={t("target_jump_host")}
                        >
                            <Select
                                aria-label={t("target_jump_host")}
                                allowClear
                                placeholder={t("target_jump_host_placeholder")}
                                value={field.state.value ?? null}
                                onChange={(value) =>
                                    field.handleChange(value ?? undefined)
                                }
                                options={targets
                                    .filter((target) => target.id !== data?.id)
                                    .map((target) => ({
                                        label: `${target.user}@${target.host}:${target.port || 22}`,
                                        value: target.id,
                                    }))}
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <form.Field name="system">
                    {(field) => (
                        <FieldContainer
                            className="targetEditorField"
                            errors={field.state.meta.errors}
                            label={t("target_system")}
                        >
                            <Select
                                aria-label={t("target_system")}
                                placeholder="Linux"
                                value={field.state.value ?? ""}
                                onChange={(value) =>
                                    field.handleChange(value ?? "")
                                }
                                options={[
                                    {
                                        label: "Linux",
                                        value: "",
                                    },
                                    {
                                        label: "Windows",
                                        value: "windows",
                                    },
                                ]}
                            />
                        </FieldContainer>
                    )}
                </form.Field>
                <div className="targetEditorFormActions">
                    <Button type="primary" htmlType="submit">
                        {t("app_btn_save")}
                    </Button>
                </div>
            </form>
        </AppDialog>
    );
}
