import {
    NumberInputControl,
    NumberInputDecrement,
    NumberInputGroup,
    NumberInputIncrement,
    NumberInput as UiNumberInput,
} from "@ui-sdk/react/number-input";
import { ChevronDown, ChevronUp } from "lucide-react";

import type { ComponentProps } from "react";

import "./index.css";

type UiNumberInputProps = ComponentProps<typeof UiNumberInput>;

export type NumberInputProps = Omit<
    UiNumberInputProps,
    | "children"
    | "defaultValue"
    | "format"
    | "onValueChange"
    | "onValueCommit"
    | "value"
> & {
    controls?: boolean;
    defaultValue?: number | null;
    format?: Intl.NumberFormatOptions;
    onChange?: (value: number | null) => void;
    onValueChange?: UiNumberInputProps["onValueChange"];
    onValueCommit?: UiNumberInputProps["onValueCommit"];
    placeholder?: string;
    precision?: number;
    value?: number | null;
};

export default function NumberInput({
    className,
    controls = true,
    defaultValue,
    format,
    id,
    onChange,
    onValueChange,
    onValueCommit,
    placeholder,
    precision,
    value,
    ...props
}: NumberInputProps) {
    const rootClassName = className
        ? `WebSSH-NumberInput ${className}`
        : "WebSSH-NumberInput";
    const numberFormat =
        precision === undefined
            ? format
            : {
                  ...format,
                  maximumFractionDigits: precision,
              };
    const isControlled = value !== undefined || defaultValue === undefined;

    const handleValueChange: UiNumberInputProps["onValueChange"] = (
        nextValue,
        details,
    ) => {
        onChange?.(nextValue);
        onValueChange?.(nextValue, details);
    };
    const handleValueCommit: UiNumberInputProps["onValueCommit"] = (
        nextValue,
        details,
    ) => {
        onChange?.(nextValue);
        onValueCommit?.(nextValue, details);
    };

    return (
        <UiNumberInput
            {...props}
            className={rootClassName}
            defaultValue={isControlled ? undefined : defaultValue}
            format={numberFormat}
            onValueChange={handleValueChange}
            onValueCommit={handleValueCommit}
            value={isControlled ? (value ?? null) : undefined}
        >
            <NumberInputGroup className="WebSSH-NumberInputGroup">
                <NumberInputControl
                    className="WebSSH-NumberInputControl"
                    id={id}
                    placeholder={placeholder}
                />
                {controls && (
                    <div className="WebSSH-NumberInputControls">
                        <NumberInputIncrement
                            aria-label="Increase"
                            {...(id ? { "aria-controls": id } : {})}
                            className="WebSSH-NumberInputButton"
                        >
                            <ChevronUp aria-hidden="true" size={12} />
                        </NumberInputIncrement>
                        <NumberInputDecrement
                            aria-label="Decrease"
                            {...(id ? { "aria-controls": id } : {})}
                            className="WebSSH-NumberInputButton"
                        >
                            <ChevronDown aria-hidden="true" size={12} />
                        </NumberInputDecrement>
                    </div>
                )}
            </NumberInputGroup>
        </UiNumberInput>
    );
}
