"use client";

import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { UserCircle, StickyNote } from "lucide-react";
import {
    RichTextToolbar,
    ToolbarButton,
    TOOLBAR_ICON_SIZE as iconSize,
} from "@/components/editor/rich-text-toolbar";

type Props = {
    editor: Editor | null;
    onLink: () => void;
    onAddNpcRef: () => void;
    onAddAnnotation: () => void;
};

export function ScenarioToolbar({ editor, onLink, onAddNpcRef, onAddAnnotation }: Props) {
    const t = useTranslations("scenario.toolbar");

    return (
        <RichTextToolbar
            editor={editor}
            onLink={onLink}
            renderExtraTools={({ hasSelection }) => (
                <>
                    {/* Annotations spéciales */}
                    <ToolbarButton onClick={onAddNpcRef} disabled={!hasSelection} title={t("npcLink")}>
                        <UserCircle size={iconSize} />
                    </ToolbarButton>
                    <ToolbarButton onClick={onAddAnnotation} disabled={!hasSelection} title={t("annotation")}>
                        <StickyNote size={iconSize} />
                    </ToolbarButton>
                </>
            )}
        />
    );
}
