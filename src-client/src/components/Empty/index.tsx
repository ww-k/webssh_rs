import { Inbox } from "lucide-react";

import type { ReactNode } from "react";

import "./index.css";

export interface EmptyProps {
    className?: string;
    description?: ReactNode;
}

export default function Empty({ className, description }: EmptyProps) {
    const classes = ["webssh-empty", className].filter(Boolean).join(" ");

    return (
        <span className={classes} role="status">
            <Inbox aria-hidden="true" className="webssh-empty-icon" />
            {description != null && (
                <span className="webssh-empty-description">{description}</span>
            )}
        </span>
    );
}
