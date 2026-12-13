import axios from "axios";

export interface Osc7InjectionOverride {
    /** `null` means the target inherits the global default. */
    enabled: boolean | null;
}

export async function getOsc7InjectionOverride(
    targetId: number,
): Promise<Osc7InjectionOverride> {
    const response = await axios.get<Osc7InjectionOverride>(
        "/api/ssh/terminal/osc7_injection",
        { params: { target_id: targetId } },
    );
    return response.data;
}

export async function setOsc7InjectionOverride(
    targetId: number,
    enabled: boolean,
): Promise<Osc7InjectionOverride> {
    const response = await axios.post<Osc7InjectionOverride>(
        "/api/ssh/terminal/osc7_injection",
        { enabled },
        { params: { target_id: targetId } },
    );
    return response.data;
}
