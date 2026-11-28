import {
    mountDialog,
    PromptDialog,
    type PromptDialogOptions,
} from "@/components/Dialog";

export type RenderPromptOptions = PromptDialogOptions;

export default function renderPrompt(
    options: RenderPromptOptions,
): Promise<string | undefined> {
    return mountDialog((finish) => (
        <PromptDialog options={options} onFinish={finish} />
    ));
}
