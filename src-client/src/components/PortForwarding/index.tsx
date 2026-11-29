import {
    DeleteOutlined,
    EditOutlined,
    LinkOutlined,
    PlusCircleTwoTone,
    ReloadOutlined,
} from "@ant-design/icons";
import { useForm } from "@tanstack/react-form";
import { toast } from "@ui-sdk/react/toast";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import "./index.css";

import {
    getPortForwardList,
    getTargetList,
    postPortForwardCreate,
    postPortForwardRemove,
    postPortForwardToggle,
    postPortForwardUpdate,
} from "@/api";
import Button from "@/components/Button";
import DataTable, { type DataTableColumn } from "@/components/DataTable";
import { AppDialog } from "@/components/Dialog";
import FieldContainer from "@/components/FieldContainer";
import Input from "@/components/Input";
import NumberInput from "@/components/NumberInput";
import PageLayout from "@/components/PageLayout";
import Popconfirm from "@/components/Popconfirm";
import Select from "@/components/Select";
import Switch from "@/components/Switch";
import getTargetName from "@/components/Target/getTargetName";
import Tooltip from "@/components/Tooltip";

import type { IPortForward, ITarget } from "@/api";

type PortForwardFormValues = {
    name: string;
    target_id: number;
    local_host: string;
    local_port: number;
    remote_host: string;
    remote_port: number;
};

const DEFAULT_PORT_FORWARD_FORM_VALUES: PortForwardFormValues = {
    name: "",
    target_id: 0,
    local_host: "127.0.0.1",
    local_port: 0,
    remote_host: "",
    remote_port: 0,
};

function getTargetEndpoint(target: ITarget) {
    return `${target.user}@${target.host}${
        target.port && target.port !== 22 ? `:${target.port}` : ""
    }`;
}

export default function PortForwarding() {
    const { t } = useTranslation();
    const [forwards, setForwards] = useState<IPortForward[]>([]);
    const [targets, setTargets] = useState<ITarget[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [removingId, setRemovingId] = useState<string>();
    const [togglingId, setTogglingId] = useState<string>();
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<IPortForward>();
    const form = useForm<
        PortForwardFormValues,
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
        defaultValues: DEFAULT_PORT_FORWARD_FORM_VALUES,
        onSubmit: async ({ value }) => create(value),
    });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [forwardList, targetList] = await Promise.all([
                getPortForwardList(),
                getTargetList(),
            ]);
            setForwards(forwardList);
            setTargets(targetList);
        } catch {
            toast.error(t("port_forward_load_failed"));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        void load();
    }, [load]);

    const openCreate = useCallback(() => {
        setEditing(undefined);
        form.reset();
        setModalOpen(true);
    }, [form]);

    const openEdit = useCallback(
        (item: IPortForward) => {
            setEditing(item);
            form.reset(
                {
                    name: item.name,
                    target_id: item.target_id,
                    local_host: item.local_host,
                    local_port: item.local_port,
                    remote_host: item.remote_host,
                    remote_port: item.remote_port,
                },
                { keepDefaultValues: true },
            );
            setModalOpen(true);
        },
        [form],
    );

    const create = useCallback(
        async (values: PortForwardFormValues) => {
            setSaving(true);
            try {
                const updated = editing
                    ? await postPortForwardUpdate({ ...values, id: editing.id })
                    : await postPortForwardCreate(values);
                if (editing) {
                    setForwards((items) =>
                        items.map((item) =>
                            item.id === updated.id ? updated : item,
                        ),
                    );
                }
                toast.success(
                    t(
                        editing
                            ? "port_forward_update_success"
                            : "port_forward_create_success",
                    ),
                );
                setModalOpen(false);
                if (!editing) await load();
            } catch {
                toast.error(
                    t(
                        editing
                            ? "port_forward_update_failed"
                            : "port_forward_create_failed",
                    ),
                );
            } finally {
                setSaving(false);
            }
        },
        [editing, load, t],
    );

    const remove = useCallback(
        async (id: string) => {
            setRemovingId(id);
            try {
                await postPortForwardRemove(id);
                setForwards((items) => items.filter((item) => item.id !== id));
                toast.success(t("port_forward_remove_success"));
            } catch {
                toast.error(t("port_forward_remove_failed"));
            } finally {
                setRemovingId(undefined);
            }
        },
        [t],
    );

    const toggle = useCallback(
        async (item: IPortForward) => {
            setTogglingId(item.id);
            try {
                const updated = await postPortForwardToggle(
                    item.id,
                    !item.enabled,
                );
                setForwards((items) =>
                    items.map((current) =>
                        current.id === updated.id ? updated : current,
                    ),
                );
                toast.success(
                    t(
                        updated.enabled
                            ? "port_forward_enable_success"
                            : "port_forward_disable_success",
                    ),
                );
            } catch {
                toast.error(
                    t(
                        item.enabled
                            ? "port_forward_disable_failed"
                            : "port_forward_enable_failed",
                    ),
                );
            } finally {
                setTogglingId(undefined);
            }
        },
        [t],
    );

    const columns: DataTableColumn<IPortForward>[] = useMemo(
        () => [
            {
                id: "name",
                header: t("port_forward_column_name"),
                accessor: (item) => item.name,
            },
            {
                id: "local_target",
                header: t("port_forward_column_local_target"),
                accessor: (item) => `${item.local_host}:${item.local_port}`,
                width: 180,
                cell: (_, item) => (
                    <span className="WebSSH-PortForwarding-LocalTarget">
                        <span>{`${item.local_host}:${item.local_port}`}</span>
                        {item.enabled && (
                            <Tooltip title={t("port_forward_open_local")}>
                                <a
                                    aria-label={t("port_forward_open_local")}
                                    href={`http://${item.local_host}:${item.local_port}`}
                                    rel="noreferrer"
                                    target="_blank"
                                >
                                    <LinkOutlined />
                                </a>
                            </Tooltip>
                        )}
                    </span>
                ),
            },
            {
                id: "remote_target",
                header: t("port_forward_column_remote_target"),
                accessor: (item) => `${item.remote_host}:${item.remote_port}`,
            },
            {
                id: "target",
                header: t("port_forward_column_target"),
                accessor: (item) => item.target_id,
                cell: (value) => {
                    const target = targets.find(
                        (item) => item.id === Number(value),
                    );
                    return target ? getTargetEndpoint(target) : String(value);
                },
            },
            {
                id: "enabled",
                header: t("port_forward_column_enabled"),
                accessor: (item) => item.enabled,
                width: 90,
                align: "center",
                cell: (_, item) => (
                    <Switch
                        aria-label={t(
                            item.enabled
                                ? "port_forward_disable"
                                : "port_forward_enable",
                        )}
                        checked={item.enabled}
                        loading={togglingId === item.id}
                        onCheckedChange={() => void toggle(item)}
                    />
                ),
            },
            {
                id: "actions",
                header: t("app_common_action"),
                accessor: () => "",
                width: 80,
                sortable: false,
                cell: (_, item) => (
                    <div className="WebSSH-Stack">
                        <Tooltip title={t("app_btn_edit")}>
                            <Button
                                aria-label={t("app_btn_edit")}
                                icon={<EditOutlined />}
                                onClick={() => openEdit(item)}
                                size="middle"
                                type="text"
                            />
                        </Tooltip>
                        <Popconfirm
                            title={t("port_forward_remove_confirm")}
                            okText={t("app_btn_ok")}
                            cancelText={t("app_btn_cancel")}
                            onConfirm={() => void remove(item.id)}
                        >
                            <Tooltip title={t("app_btn_delete")}>
                                <Button
                                    aria-label={t("app_btn_delete")}
                                    danger
                                    icon={<DeleteOutlined />}
                                    loading={removingId === item.id}
                                    size="middle"
                                    type="text"
                                />
                            </Tooltip>
                        </Popconfirm>
                    </div>
                ),
            },
        ],
        [openEdit, remove, removingId, t, targets, toggle, togglingId],
    );

    return (
        <>
            <PageLayout
                className="WebSSH-PortForwarding"
                toolbar={
                    <div className="WebSSH-Stack">
                        <Tooltip title={t("port_forward_create")}>
                            <Button
                                icon={<PlusCircleTwoTone />}
                                onClick={openCreate}
                            />
                        </Tooltip>
                        <Tooltip title={t("app_btn_refresh")}>
                            <Button
                                aria-label={t("app_btn_refresh")}
                                icon={<ReloadOutlined />}
                                loading={loading}
                                onClick={() => void load()}
                            />
                        </Tooltip>
                    </div>
                }
            >
                <DataTable
                    className="WebSSH-PortForwarding-Table"
                    columns={columns}
                    data={forwards}
                    emptyContent={t("port_forward_empty")}
                    getRowId={(item) => item.id}
                    loading={loading}
                    rowHeight={33}
                    selectable={false}
                    virtual
                />
            </PageLayout>
            <AppDialog
                title={t(editing ? "port_forward_edit" : "port_forward_create")}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                footer={
                    <>
                        <Button onClick={() => setModalOpen(false)}>
                            {t("app_btn_cancel")}
                        </Button>
                        <Button
                            loading={saving}
                            type="primary"
                            onClick={() => void form.handleSubmit()}
                        >
                            {t("app_btn_save")}
                        </Button>
                    </>
                }
            >
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void form.handleSubmit();
                    }}
                >
                    <form.Field
                        name="name"
                        validators={{
                            onChange: ({ value }) =>
                                value.trim()
                                    ? undefined
                                    : t("port_forward_name_required"),
                        }}
                    >
                        {(field) => (
                            <FieldContainer
                                className="portForwardField"
                                required
                                errors={field.state.meta.errors}
                                label={t("port_forward_name")}
                            >
                                <Input
                                    value={field.state.value}
                                    onChange={(event) =>
                                        field.handleChange(event.target.value)
                                    }
                                    placeholder={t(
                                        "port_forward_name_placeholder",
                                    )}
                                />
                            </FieldContainer>
                        )}
                    </form.Field>
                    <form.Field
                        name="target_id"
                        validators={{
                            onChange: ({ value }) =>
                                value
                                    ? undefined
                                    : t("port_forward_target_required"),
                        }}
                    >
                        {(field) => (
                            <FieldContainer
                                className="portForwardField"
                                required
                                errors={field.state.meta.errors}
                                label={t("port_forward_jump_host")}
                            >
                                <Select
                                    aria-label={t("port_forward_jump_host")}
                                    showSearch={{ optionFilterProp: "label" }}
                                    placeholder={t(
                                        "port_forward_jump_host_placeholder",
                                    )}
                                    value={field.state.value || null}
                                    onChange={(value) =>
                                        field.handleChange(value ?? 0)
                                    }
                                    options={targets.map((target) => ({
                                        label: getTargetName(target),
                                        value: target.id,
                                    }))}
                                />
                            </FieldContainer>
                        )}
                    </form.Field>
                    <div className="WebSSH-PortForwarding-Compact">
                        <form.Field
                            name="remote_host"
                            validators={{
                                onChange: ({ value }) =>
                                    value.trim()
                                        ? undefined
                                        : t(
                                              "port_forward_remote_host_required",
                                          ),
                            }}
                        >
                            {(field) => (
                                <FieldContainer
                                    className="portForwardField WebSSH-PortForwarding-HostField"
                                    required
                                    errors={field.state.meta.errors}
                                    label={t("port_forward_remote_host")}
                                >
                                    <Input
                                        value={field.state.value}
                                        onChange={(event) =>
                                            field.handleChange(
                                                event.target.value,
                                            )
                                        }
                                        placeholder={t(
                                            "port_forward_remote_host_placeholder",
                                        )}
                                    />
                                </FieldContainer>
                            )}
                        </form.Field>
                        <form.Field
                            name="remote_port"
                            validators={{
                                onChange: ({ value }) =>
                                    value >= 1 && value <= 65535
                                        ? undefined
                                        : "Port must be between 1 and 65535",
                            }}
                        >
                            {(field) => (
                                <FieldContainer
                                    className="portForwardField WebSSH-PortForwarding-PortField"
                                    required
                                    errors={field.state.meta.errors}
                                    label={t("port_forward_remote_port")}
                                >
                                    <NumberInput
                                        controls={false}
                                        value={field.state.value || null}
                                        onChange={(value) =>
                                            field.handleChange(value ?? 0)
                                        }
                                    />
                                </FieldContainer>
                            )}
                        </form.Field>
                    </div>
                    <div className="WebSSH-PortForwarding-Compact">
                        <form.Field
                            name="local_host"
                            validators={{
                                onChange: ({ value }) =>
                                    value.trim()
                                        ? undefined
                                        : t("port_forward_local_host_required"),
                            }}
                        >
                            {(field) => (
                                <FieldContainer
                                    className="portForwardField WebSSH-PortForwarding-HostField"
                                    required
                                    errors={field.state.meta.errors}
                                    label={t("port_forward_local_host")}
                                >
                                    <Input
                                        value={field.state.value}
                                        onChange={(event) =>
                                            field.handleChange(
                                                event.target.value,
                                            )
                                        }
                                    />
                                </FieldContainer>
                            )}
                        </form.Field>
                        <form.Field
                            name="local_port"
                            validators={{
                                onChange: ({ value }) =>
                                    value >= 1 && value <= 65535
                                        ? undefined
                                        : "Port must be between 1 and 65535",
                            }}
                        >
                            {(field) => (
                                <FieldContainer
                                    className="portForwardField WebSSH-PortForwarding-PortField"
                                    required
                                    errors={field.state.meta.errors}
                                    label={t("port_forward_local_port")}
                                >
                                    <NumberInput
                                        controls={false}
                                        value={field.state.value || null}
                                        onChange={(value) =>
                                            field.handleChange(value ?? 0)
                                        }
                                    />
                                </FieldContainer>
                            )}
                        </form.Field>
                    </div>
                </form>
            </AppDialog>
        </>
    );
}
