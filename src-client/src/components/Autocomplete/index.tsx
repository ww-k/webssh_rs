import {
    AutocompleteClear,
    AutocompleteContent,
    AutocompleteEmpty,
    AutocompleteInput,
    AutocompleteList,
    Autocomplete as UiAutocomplete,
} from "@ui-sdk/react/autocomplete";
import { X } from "lucide-react";

import type { ComponentProps } from "react";

import "./index.css";

export interface AutocompleteOption {
    label: string;
    value: string;
}

type AutocompleteProps = Omit<
    ComponentProps<typeof AutocompleteInput>,
    "value" | "defaultValue" | "onChange"
> & {
    allowClear?: boolean;
    onChange?: (value: string) => void;
    openOnFocus?: boolean;
    options?: AutocompleteOption[];
    value?: string;
};

export default function Autocomplete({
    allowClear = false,
    onChange,
    openOnFocus = true,
    options = [],
    value,
    ...inputProps
}: AutocompleteProps) {
    return (
        <UiAutocomplete
            items={options.map((option) => option.value)}
            openOnFocus={openOnFocus}
            value={value}
            onValueChange={onChange}
        >
            <div className="WebSSH-AutocompleteField">
                <AutocompleteInput
                    {...inputProps}
                    className={`WebSSH-AutocompleteInput${allowClear ? " has-clear" : ""}${inputProps.className ? ` ${inputProps.className}` : ""}`}
                />
                {allowClear && (
                    <AutocompleteClear
                        aria-label="Clear input"
                        className="WebSSH-AutocompleteClear"
                    >
                        <X aria-hidden="true" size={14} />
                    </AutocompleteClear>
                )}
            </div>
            <AutocompleteContent className="WebSSH-AutocompleteContent">
                <AutocompleteEmpty className="WebSSH-AutocompleteEmpty">
                    No options
                </AutocompleteEmpty>
                <AutocompleteList className="WebSSH-AutocompleteList" />
            </AutocompleteContent>
        </UiAutocomplete>
    );
}
