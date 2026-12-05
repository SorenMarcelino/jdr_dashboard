"use client";

import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { Link, UserCircle, StickyNote, EyeOff, ScrollText, Landmark } from "lucide-react";
import {
    RichTextToolbar,
    ToolbarButton,
    ToolbarSeparator,
    TOOLBAR_ICON_SIZE as iconSize,
} from "@/components/editor/rich-text-toolbar";

type Props = {
    editor: Editor | null;
    onAddPageLink: () => void;
    onAddNpcRef: () => void;
    onAddAnnotation: () => void;
    onAddRuleRef: () => void;
    onAddLoreRef: () => void;
};

export function ScenarioToolbar({ editor, onAddPageLink, onAddNpcRef, onAddAnnotation, onAddRuleRef, onAddLoreRef }: Props) {
    const t = useTranslations("scenario.toolbar");

    return (
        <RichTextToolbar
            editor={editor}
            renderExtraTools={({ editor: ed, hasSelection }) => (
                <>
                    <ToolbarButton onClick={() => ed.chain().focus().toggleGmOnlyBlock().run()} isActive={ed.isActive("gmOnlyBlock")} title={t("gmOnlyBlock")}>
                        <EyeOff size={iconSize} />
                    </ToolbarButton>

                    <ToolbarSeparator />

                    {/* Annotations spéciales */}
                    <ToolbarButton onClick={onAddPageLink} disabled={!hasSelection} title={t("pageLink")}>
                        <Link size={iconSize} />
                    </ToolbarButton>
                    <ToolbarButton onClick={onAddNpcRef} disabled={!hasSelection} title={t("npcLink")}>
                        <UserCircle size={iconSize} />
                    </ToolbarButton>
                    <ToolbarButton onClick={onAddAnnotation} disabled={!hasSelection} title={t("annotation")}>
                        <StickyNote size={iconSize} />
                    </ToolbarButton>
                    <ToolbarButton onClick={onAddRuleRef} disabled={!hasSelection} title={t("linkRule")}>
                        <ScrollText size={iconSize} />
                    </ToolbarButton>
                    <ToolbarButton onClick={onAddLoreRef} disabled={!hasSelection} title={t("linkLore")}>
                        <Landmark size={iconSize} />
                    </ToolbarButton>
                </>
            )}
        />
    );
}
