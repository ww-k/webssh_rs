import { useEffect, useRef, useState } from "react";

import Button from "@/components/Button";
import Input from "@/components/Input";

import { AppDialog } from "./index";

export interface PromptDialogOptions {
    title: string;
    defaultValue?: string;
    okText?: string;
    cancelText?: string;
    password?: boolean;
}

export function PromptDialog({
    options,
    onFinish,
}: {
    options: PromptDialogOptions;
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
