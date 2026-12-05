import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import { ScenarioHighlight } from "@/components/scenario/editor/extensions/ScenarioHighlight";
import { IndentExtension } from "@/components/scenario/editor/extensions/IndentExtension";

// Socle commun des éditeurs de texte riche (Scénario, Règles, Lore) : tout
// ce que RichTextToolbar sait produire. Les lecteurs doivent charger les mêmes
// extensions, sinon couleurs, surlignages et retraits sont perdus à l'affichage.
export const richTextExtensions = [StarterKit, TextStyle, Color, ScenarioHighlight, IndentExtension];
