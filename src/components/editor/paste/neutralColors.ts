import { Fragment, Slice, type Node } from "@tiptap/pm/model";

// Noir, blanc et gris fournis par Word ou une page web : illisibles sur le
// thème opposé. Sans couleur explicite, le texte prend celle du thème.

const NEUTRAL_NAMES =
    /^(?:black|white|windowtext|silver|gainsboro|whitesmoke|(?:dark|light|dim|slate|darkslate|lightslate)?gr[ae]y)$/;
// Écart maximal entre composantes : les gris à peine teintés comptent aussi.
const MAX_CHROMA = 16;

function channels(color: string): number[] | null {
    const hex = /^#([0-9a-f]{3,8})$/.exec(color)?.[1];
    if (hex) {
        const long = hex.length <= 4 ? [...hex].map((c) => c + c).join("") : hex;
        return long.length < 6 ? null : [0, 2, 4].map((i) => parseInt(long.slice(i, i + 2), 16));
    }
    const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(color);
    return rgb ? rgb.slice(1, 4).map(Number) : null;
}

export function isNeutralColor(value: unknown): boolean {
    if (typeof value !== "string") return false;
    const color = value.trim().toLowerCase();
    if (NEUTRAL_NAMES.test(color)) return true;
    const rgb = channels(color);
    return rgb !== null && Math.max(...rgb) - Math.min(...rgb) <= MAX_CHROMA;
}

function cleanNode(node: Node): Node {
    if (!node.isText) return node.copy(cleanFragment(node.content));
    const marks = node.marks.flatMap((mark) => {
        if (mark.type.name !== "textStyle" || !isNeutralColor(mark.attrs.color)) return [mark];
        const attrs = { ...mark.attrs, color: null };
        return Object.values(attrs).some((v) => v != null) ? [mark.type.create(attrs)] : [];
    });
    return node.mark(marks);
}

function cleanFragment(fragment: Fragment): Fragment {
    const nodes: Node[] = [];
    fragment.forEach((node) => nodes.push(cleanNode(node)));
    return Fragment.fromArray(nodes);
}

export function stripNeutralColors(slice: Slice): Slice {
    return new Slice(cleanFragment(slice.content), slice.openStart, slice.openEnd);
}
