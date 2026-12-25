import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import { TableKit } from "@tiptap/extension-table";
import { ScenarioHighlight } from "@/components/scenario/editor/extensions/ScenarioHighlight";
import { IndentExtension } from "@/components/scenario/editor/extensions/IndentExtension";
import { GmOnlyBlock } from "@/components/scenario/editor/extensions/GmOnlyBlock";
import { HeadingId } from "@/components/scenario/editor/extensions/HeadingId";
import { InternalLinkMark } from "@/components/editor/links/InternalLinkMark";
import { PasteCleanup } from "@/components/editor/paste/PasteCleanup";

// Socle commun des éditeurs de texte riche (Scénario, Règles, Lore) : tout
// ce que RichTextToolbar sait produire. Les lecteurs doivent charger les mêmes
// extensions, sinon couleurs, surlignages, retraits, tableaux et blocs MJ sont
// perdus à l'affichage. Le redimensionnement des colonnes n'est actif qu'en
// édition ; les largeurs enregistrées sont respectées en lecture.
// Le bloc « MJ uniquement » est retiré par le serveur avant tout envoi d'une
// entrée Règles/Lore à un joueur (back/utils/stripGmOnlyContent.mjs).
export const richTextExtensions = [
    StarterKit,
    TextStyle,
    Color,
    ScenarioHighlight,
    IndentExtension,
    TableKit.configure({ table: { resizable: true } }),
    GmOnlyBlock,
    HeadingId,
    InternalLinkMark,
    PasteCleanup,
];
