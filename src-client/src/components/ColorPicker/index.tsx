import {
    ColorPickerArea,
    ColorPickerAreaThumb,
    ColorPickerEyeDropper,
    ColorPickerInput,
    ColorPickerSlider,
    ColorPickerSliderThumb,
    ColorPickerSwatch,
    ColorPicker as UiColorPicker,
} from "@ui-sdk/react/color-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { Pipette } from "lucide-react";
import { useEffect, useState } from "react";

import type { CSSProperties } from "react";

import "./index.css";

export interface ColorPickerProps {
    "aria-label"?: string;
    className?: string;
    disabled?: boolean;
    onChange?: (color: string) => void;
    onChangeComplete?: (color: string) => void;
    showText?: boolean;
    style?: CSSProperties;
    value: string;
}

export default function ColorPicker({
    "aria-label": ariaLabel = "Color",
    className,
    disabled = false,
    onChange,
    onChangeComplete,
    showText = false,
    style,
    value,
}: ColorPickerProps) {
    const [draftValue, setDraftValue] = useState(value);

    useEffect(() => {
        setDraftValue(value);
    }, [value]);

    const rootClassName = className
        ? `WebSSH-ColorPicker ${className}`
        : "WebSSH-ColorPicker";

    return (
        <UiColorPicker
            aria-label={ariaLabel}
            className={rootClassName}
            value={draftValue}
            onValueChange={(nextValue) => {
                setDraftValue(nextValue);
                onChange?.(nextValue);
            }}
            onValueCommit={(nextValue) => {
                setDraftValue(nextValue);
                onChangeComplete?.(nextValue);
            }}
            format="hex"
            space="hsv"
            disabled={disabled}
        >
            <Popover>
                <PopoverTrigger
                    aria-label={ariaLabel}
                    className="WebSSH-ColorPickerTrigger"
                    disabled={disabled}
                    style={style}
                >
                    <ColorPickerSwatch className="WebSSH-ColorPickerSwatch" />
                    {showText && (
                        <span className="WebSSH-ColorPickerText">
                            {draftValue}
                        </span>
                    )}
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="WebSSH-ColorPickerContent"
                    side="bottom"
                    sideOffset={8}
                >
                    <ColorPickerArea className="WebSSH-ColorPickerArea">
                        <ColorPickerAreaThumb className="WebSSH-ColorPickerAreaThumb" />
                    </ColorPickerArea>
                    <ColorPickerSlider
                        channel="hue"
                        className="WebSSH-ColorPickerSlider"
                    >
                        <ColorPickerSliderThumb className="WebSSH-ColorPickerSliderThumb" />
                    </ColorPickerSlider>
                    <div className="WebSSH-ColorPickerInputRow">
                        <ColorPickerSwatch className="WebSSH-ColorPickerSwatch" />
                        <ColorPickerInput
                            aria-label={`${ariaLabel} value`}
                            className="WebSSH-ColorPickerInput"
                        />
                        <ColorPickerEyeDropper
                            aria-label="Pick color from screen"
                            className="WebSSH-ColorPickerEyeDropper"
                        >
                            <Pipette size={14} />
                        </ColorPickerEyeDropper>
                    </div>
                </PopoverContent>
            </Popover>
        </UiColorPicker>
    );
}
