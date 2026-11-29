import type { ReactNode } from "react";

import "./index.css";

export default function FieldContainer({
    label,
    required = false,
    hidden = false,
    errors,
    className,
    children,
}: {
    label?: ReactNode;
    required?: boolean;
    hidden?: boolean;
    errors?: unknown[];
    className?: string;
    children: ReactNode;
}) {
    if (hidden) return null;
    const hasError = Boolean(errors?.length);

    return (
        <div
            className={[
                "webssh-field-container",
                hasError && "has-error",
                className,
            ]
                .filter(Boolean)
                .join(" ")}
        >
            {label && (
                <label className="webssh-field-label">
                    {required && (
                        <span
                            aria-hidden="true"
                            className="webssh-field-required"
                        >
                            *
                        </span>
                    )}
                    {label}
                </label>
            )}
            {children}
            {errors?.map((error) => (
                <div className="webssh-field-error" key={String(error)}>
                    {String(error)}
                </div>
            ))}
        </div>
    );
}
