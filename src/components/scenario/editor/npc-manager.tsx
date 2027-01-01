"use client";

import { useState, useEffect, useCallback, useId } from "react";
import axios from "axios";
import { Plus, Pencil, Trash2, ArrowLeft, Search, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GenericCharacterSheet, type Template as SheetTemplate } from "@/components/character-sheet/GenericCharacterSheet";
import { sendSheet } from "@/lib/sheet-request";
import { NpcCategoryBadge } from "@/components/scenario/NpcCategoryBadge";
import { API_URL } from "@/lib/api";
import { groupNpcs, listCategories, matchesSearch, resolveCategory, sortNpcs } from "@/lib/npc-categories";

const API = API_URL;

type NpcSheet = {
    _id: string;
    npcName: string;
    npcCategory?: string;
    systemId: string;
    values: Record<string, unknown>;
};

type Template = SheetTemplate & {
    systemId: string;
};

type Props = {
    gameId: string;
    systemId: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

type View = { type: "list" } | { type: "create" } | { type: "edit"; sheetId: string };

export function NpcManager({ gameId, systemId, open, onOpenChange }: Props) {
    const [view, setView] = useState<View>({ type: "list" });
    const [sheets, setSheets] = useState<NpcSheet[]>([]);
    const [template, setTemplate] = useState<Template | null>(null);
    const [loading, setLoading] = useState(true);
    const [npcName, setNpcName] = useState("");
    const [npcCategory, setNpcCategory] = useState("");
    const [creating, setCreating] = useState(false);
    // Gardés ici, pas dans ListView : ils survivent à l'ouverture d'une fiche.
    const [search, setSearch] = useState("");
    const [groupByCategory, setGroupByCategory] = useState(false);
    const [deleting, setDeleting] = useState<string | null>(null);

    const loadSheets = useCallback(async () => {
        try {
            const { data } = await axios.get(`${API}/games/${gameId}/npc-sheets`, { withCredentials: true });
            if (data.success) setSheets(data.sheets);
        } catch {
            /* ignore */
        }
    }, [gameId]);

    const loadTemplate = useCallback(async () => {
        if (!systemId) return;
        try {
            const { data } = await axios.get(`${API}/character-sheets/templates/${systemId}`, { withCredentials: true });
            if (data.success) setTemplate(data.template);
        } catch {
            /* ignore */
        }
    }, [systemId]);

    useEffect(() => {
        if (!open) return;
        setLoading(true);
        Promise.all([loadSheets(), loadTemplate()]).finally(() => setLoading(false));
    }, [open, loadSheets, loadTemplate]);

    const categories = listCategories(sheets);
    const editedSheet = view.type === "edit" ? sheets.find((s) => s._id === view.sheetId) : undefined;

    const backToList = () => {
        setView({ type: "list" });
        setNpcName("");
        setNpcCategory("");
    };

    // Reset view when dialog closes
    useEffect(() => {
        if (!open) {
            setView({ type: "list" });
            setNpcName("");
            setNpcCategory("");
            setSearch("");
        }
    }, [open]);

    const handleCreate = async () => {
        if (!npcName.trim() || !systemId) return;
        setCreating(true);
        try {
            const { data } = await axios.post(
                `${API}/games/${gameId}/npc-sheets`,
                { npcName: npcName.trim(), npcCategory: resolveCategory(npcCategory, sheets), systemId },
                { withCredentials: true }
            );
            if (data.success) {
                setNpcName("");
                setNpcCategory("");
                setSheets((prev) => [...prev, data.sheet]);
                setView({ type: "edit", sheetId: data.sheet._id });
            }
        } catch {
            /* ignore */
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = async (sheetId: string) => {
        setDeleting(sheetId);
        try {
            const { data } = await axios.delete(`${API}/games/${gameId}/npc-sheets/${sheetId}`, { withCredentials: true });
            if (data.success) {
                setSheets((prev) => prev.filter((s) => s._id !== sheetId));
            }
        } catch {
            /* ignore */
        } finally {
            setDeleting(null);
        }
    };

    // Champs modifiés seulement. La liste est mise à jour dès l'envoi : rouvrir
    // la fiche aussitôt montre ce qui vient d'être saisi.
    const handleSaveSheet = async (sheetId: string, patch: Record<string, unknown>, keepalive: boolean) => {
        setSheets((prev) =>
            prev.map((s) => (s._id === sheetId ? { ...s, values: { ...s.values, ...patch } } : s))
        );
        await sendSheet("PUT", `${API}/games/${gameId}/npc-sheets/${sheetId}`, { values: patch }, keepalive);
    };

    const handleSaveNpcName = async (sheetId: string, name: string) => {
        const { data } = await axios.put(
            `${API}/games/${gameId}/npc-sheets/${sheetId}`,
            { npcName: name },
            { withCredentials: true }
        );
        if (data.success) {
            setSheets((prev) => prev.map((s) => (s._id === sheetId ? { ...s, npcName: data.sheet.npcName } : s)));
        }
    };

    const handleSaveNpcCategory = async (sheetId: string, category: string) => {
        const { data } = await axios.put(
            `${API}/games/${gameId}/npc-sheets/${sheetId}`,
            { npcCategory: category },
            { withCredentials: true }
        );
        if (data.success) {
            setSheets((prev) => prev.map((s) => (s._id === sheetId ? { ...s, npcCategory: data.sheet.npcCategory } : s)));
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {view.type !== "list" && (
                            <button
                                onClick={backToList}
                                className="p-1 hover:bg-muted rounded transition-colors"
                            >
                                <ArrowLeft size={16} />
                            </button>
                        )}
                        {view.type === "list" && "Personnages non joueurs"}
                        {view.type === "create" && "Nouveau PNJ"}
                        {view.type === "edit" && `Fiche — ${editedSheet?.npcName ?? ""}`}
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto min-h-0">
                    {loading ? (
                        <p className="text-sm text-muted-foreground text-center py-8">Chargement...</p>
                    ) : view.type === "list" ? (
                        <ListView
                            sheets={sheets}
                            deleting={deleting}
                            search={search}
                            groupByCategory={groupByCategory}
                            onSearchChange={setSearch}
                            onGroupByCategoryChange={setGroupByCategory}
                            onEdit={(sheet) => setView({ type: "edit", sheetId: sheet._id })}
                            onDelete={handleDelete}
                            onCreate={() => setView({ type: "create" })}
                        />
                    ) : view.type === "create" ? (
                        <CreateView
                            npcName={npcName}
                            npcCategory={npcCategory}
                            categories={categories}
                            creating={creating}
                            onNameChange={setNpcName}
                            onCategoryChange={setNpcCategory}
                            onCreate={handleCreate}
                        />
                    ) : editedSheet ? (
                        <EditView
                            key={editedSheet._id}
                            sheet={editedSheet}
                            sheets={sheets}
                            template={template}
                            systemId={systemId}
                            onSave={handleSaveSheet}
                            onSaveNpcName={handleSaveNpcName}
                            onSaveNpcCategory={handleSaveNpcCategory}
                        />
                    ) : null}
                </div>
            </DialogContent>
        </Dialog>
    );
}

// ── List view ──

function ListView({
    sheets,
    deleting,
    search,
    groupByCategory,
    onSearchChange,
    onGroupByCategoryChange,
    onEdit,
    onDelete,
    onCreate,
}: {
    sheets: NpcSheet[];
    deleting: string | null;
    search: string;
    groupByCategory: boolean;
    onSearchChange: (v: string) => void;
    onGroupByCategoryChange: (v: boolean) => void;
    onEdit: (sheet: NpcSheet) => void;
    onDelete: (id: string) => void;
    onCreate: () => void;
}) {
    const t = useTranslations("scenario.npc");

    const filtered = sheets.filter((s) => matchesSearch([s.npcName, s.npcCategory], search));

    const renderSheet = (sheet: NpcSheet) => (
        <div
            key={sheet._id}
            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border hover:bg-muted/50 transition-colors"
        >
            <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-medium truncate">{sheet.npcName}</span>
                <NpcCategoryBadge category={sheet.npcCategory} />
            </div>
            <div className="flex items-center gap-1 shrink-0">
                <button
                    onClick={() => onEdit(sheet)}
                    className="p-1.5 rounded hover:bg-muted transition-colors"
                    title="Modifier"
                >
                    <Pencil size={14} />
                </button>
                <button
                    onClick={() => onDelete(sheet._id)}
                    disabled={deleting === sheet._id}
                    className="p-1.5 rounded hover:bg-destructive/10 text-destructive transition-colors"
                    title="Supprimer"
                >
                    <Trash2 size={14} />
                </button>
            </div>
        </div>
    );

    return (
        <div className="flex flex-col gap-2">
            {sheets.length > 0 && (
                <div className="flex flex-col gap-2 pb-1">
                    <div className="relative">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                        <input
                            type="text"
                            placeholder={t("search")}
                            aria-label={t("search")}
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="w-full pl-7 pr-3 py-1.5 text-sm border rounded bg-background"
                        />
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => onGroupByCategoryChange(false)}
                            aria-pressed={!groupByCategory}
                            className={`flex-1 px-2 py-1 text-xs rounded ${!groupByCategory ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        >
                            {t("viewList")}
                        </button>
                        <button
                            onClick={() => onGroupByCategoryChange(true)}
                            aria-pressed={groupByCategory}
                            className={`flex-1 flex items-center justify-center gap-1 px-2 py-1 text-xs rounded ${groupByCategory ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        >
                            <Tags size={12} />
                            {t("viewByCategory")}
                        </button>
                    </div>
                </div>
            )}
            {sheets.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                    Aucun PNJ pour le moment.
                </p>
            ) : filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">{t("noResults")}</p>
            ) : groupByCategory ? (
                groupNpcs(filtered).map((group) => (
                    <div key={group.category} className="flex flex-col gap-2">
                        <h3 className="px-1 pt-2 text-[0.625rem] uppercase tracking-wide text-muted-foreground font-semibold">
                            {group.category || t("noCategory")}
                        </h3>
                        {group.npcs.map(renderSheet)}
                    </div>
                ))
            ) : (
                sortNpcs(filtered).map(renderSheet)
            )}
            <Button variant="outline" size="sm" className="mt-2" onClick={onCreate}>
                <Plus size={14} className="mr-1.5" />
                Nouveau PNJ
            </Button>
        </div>
    );
}

// ── Category field ──

function CategoryInput({
    id,
    value,
    categories,
    onChange,
    onBlur,
    className,
    disabled,
}: {
    id: string;
    value: string;
    categories: string[];
    onChange: (v: string) => void;
    onBlur?: () => void;
    className?: string;
    disabled?: boolean;
}) {
    const t = useTranslations("scenario.npc");

    return (
        <>
            <Input
                id={id}
                list={`${id}-suggestions`}
                value={value}
                maxLength={80}
                onChange={(e) => onChange(e.target.value)}
                onBlur={onBlur}
                placeholder={t("categoryPlaceholder")}
                className={className}
                disabled={disabled}
            />
            <datalist id={`${id}-suggestions`}>
                {categories.map((category) => (
                    <option key={category} value={category} />
                ))}
            </datalist>
        </>
    );
}

// ── Create view ──

function CreateView({
    npcName,
    npcCategory,
    categories,
    creating,
    onNameChange,
    onCategoryChange,
    onCreate,
}: {
    npcName: string;
    npcCategory: string;
    categories: string[];
    creating: boolean;
    onNameChange: (v: string) => void;
    onCategoryChange: (v: string) => void;
    onCreate: () => void;
}) {
    const t = useTranslations("scenario.npc");
    const categoryId = useId();

    return (
        <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium">Nom du PNJ</label>
                <Input
                    value={npcName}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="Ex : Inspecteur Moreau"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && onCreate()}
                />
            </div>
            <div className="flex flex-col gap-2">
                <label htmlFor={categoryId} className="text-sm font-medium">{t("categoryLabel")}</label>
                <CategoryInput
                    id={categoryId}
                    value={npcCategory}
                    categories={categories}
                    onChange={onCategoryChange}
                />
            </div>
            <Button onClick={onCreate} disabled={!npcName.trim() || creating} size="sm">
                {creating ? "Création..." : "Créer et éditer la fiche"}
            </Button>
        </div>
    );
}

// ── Edit view ──

function EditView({
    sheet,
    sheets,
    template,
    systemId,
    onSave,
    onSaveNpcName,
    onSaveNpcCategory,
}: {
    sheet: NpcSheet;
    sheets: NpcSheet[];
    template: Template | null;
    systemId: string | null;
    onSave: (sheetId: string, patch: Record<string, unknown>, keepalive: boolean) => Promise<void>;
    onSaveNpcName: (sheetId: string, name: string) => Promise<void>;
    onSaveNpcCategory: (sheetId: string, category: string) => Promise<void>;
}) {
    const [editName, setEditName] = useState(sheet.npcName);
    const [savingName, setSavingName] = useState(false);
    const savedCategory = sheet.npcCategory ?? "";
    const [editCategory, setEditCategory] = useState(savedCategory);
    const [savingCategory, setSavingCategory] = useState(false);
    const t = useTranslations("scenario.npc");
    const categoryId = useId();

    const handleNameBlur = async () => {
        if (editName.trim() && editName !== sheet.npcName) {
            setSavingName(true);
            try { await onSaveNpcName(sheet._id, editName.trim()); }
            finally { setSavingName(false); }
        }
    };

    const handleCategoryBlur = async () => {
        const category = resolveCategory(editCategory, sheets, sheet._id);
        setEditCategory(category);
        if (category === savedCategory) return;
        setSavingCategory(true);
        try {
            await onSaveNpcCategory(sheet._id, category);
        } catch {
            setEditCategory(savedCategory);
        } finally {
            setSavingCategory(false);
        }
    };

    if (!template || !systemId) {
        return <p className="text-sm text-muted-foreground text-center py-8">Template introuvable.</p>;
    }

    // Build instance object compatible with GenericCharacterSheet
    const instance = {
        _id: sheet._id,
        systemId: sheet.systemId,
        values: sheet.values,
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 px-1">
                <label className="text-xs font-medium text-muted-foreground shrink-0">Nom PNJ</label>
                <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onBlur={handleNameBlur}
                    className="h-8 text-sm"
                    disabled={savingName}
                />
            </div>
            <div className="flex items-center gap-2 px-1">
                <label htmlFor={categoryId} className="text-xs font-medium text-muted-foreground shrink-0">
                    {t("categoryLabel")}
                </label>
                <CategoryInput
                    id={categoryId}
                    value={editCategory}
                    categories={listCategories(sheets)}
                    onChange={setEditCategory}
                    onBlur={handleCategoryBlur}
                    className="h-8 text-sm"
                    disabled={savingCategory}
                />
            </div>

            <GenericCharacterSheet
                template={template}
                instance={instance}
                isEditable={true}
                onSave={(patch, { keepalive }) => onSave(sheet._id, patch, keepalive)}
            />
        </div>
    );
}
