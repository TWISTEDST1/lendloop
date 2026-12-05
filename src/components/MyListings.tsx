"use client";

import { useMutation, useQuery } from "convex/react";
import { Check, ImagePlus, Images, Package, Pencil, Plus, Trash, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { CATEGORIES, CONDITIONS } from "@convex/lib/validators";
import { errorMessage, timeAgo } from "@/lib/format";
import { CategoryIcon } from "./CategoryIcon";
import { PhotoViewer } from "./PhotoViewer";
import { Badge, Button, Empty, ErrorText, Field, inputClass, Loading, Panel } from "./ui";

const MAX_PHOTOS = 2;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Category = (typeof CATEGORIES)[number];
type Condition = (typeof CONDITIONS)[number];
type MyTool = { _id: Id<"tools">; name: string; category: Category; condition: Condition; description: string };

export function MyListings() {
  const tools = useQuery(api.tools.mine);
  const [editing, setEditing] = useState<Id<"tools"> | null>(null);
  const [viewing, setViewing] = useState<{ name: string; photos: string[] } | null>(null);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <NewToolForm />
      <Panel title={`Your listings${tools ? ` (${tools.length})` : ""}`} icon={Package} flush>
        {tools === undefined ? (
          <div className="px-5">
            <Loading />
          </div>
        ) : tools.length === 0 ? (
          <div className="p-5">
            <Empty icon={Package}>You haven&apos;t listed anything yet. Your first listing helps a neighbour.</Empty>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {tools.map((t) => (
              <li key={t._id} className="px-5 py-4">
                <div className="flex items-center gap-4">
                {t.images.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setViewing({ name: t.name, photos: t.images })}
                    className="relative size-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-line"
                    aria-label={`View photos of ${t.name}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Convex storage URL */}
                    <img src={t.images[0]} alt="" className="size-full object-cover" />
                    {t.images.length > 1 && (
                      <span className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded bg-black/60 px-1 text-[10px] text-white">
                        <Images aria-hidden className="size-3" />
                        {t.images.length}
                      </span>
                    )}
                  </button>
                ) : (
                  <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-canvas">
                    <CategoryIcon category={t.category} size="sm" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.name}</p>
                  <p className="text-xs text-muted">
                    {t.category} · listed {timeAgo(t._creationTime)}
                  </p>
                  <div className="mt-1.5">
                    <Badge>{t.condition}</Badge>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                  <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditing(editing === t._id ? null : t._id)}>
                    Edit
                  </Button>
                  <RemoveButton toolId={t._id} />
                </div>
                </div>
                {editing === t._id && <EditToolForm tool={t} onDone={() => setEditing(null)} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {viewing && <PhotoViewer title={viewing.name} photos={viewing.photos} onClose={() => setViewing(null)} />}
    </div>
  );
}

export function RemoveButton({ toolId, label = "Remove" }: { toolId: Id<"tools">; label?: string }) {
  const remove = useMutation(api.tools.remove);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="text-right">
      <Button
        variant="danger"
        size="sm"
        icon={Trash}
        disabled={busy}
        onClick={async () => {
          if (!confirm("Remove this listing? Its photos are deleted and pending requests are declined.")) return;
          setBusy(true);
          try {
            await remove({ toolId });
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {label}
      </Button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

// Editing changes the words only. The server checks again that the listing is mine,
// so this form cannot be used to change somebody else's listing.
function EditToolForm({ tool, onDone }: { tool: MyTool; onDone: () => void }) {
  const update = useMutation(api.tools.update);
  const [name, setName] = useState(tool.name);
  const [category, setCategory] = useState<Category>(tool.category);
  const [condition, setCondition] = useState<Condition>(tool.condition);
  const [description, setDescription] = useState(tool.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await update({ toolId: tool._id, name, category, condition, description });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 rounded-xl bg-canvas p-4">
      <Field label="Name">
        <input required minLength={3} maxLength={80} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Condition">
          <select className={inputClass} value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
            {CONDITIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description" hint={`${description.length}/1000`}>
        <textarea maxLength={1000} rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <ErrorText message={error} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" icon={Check} disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

type Picked = { file: File; preview: string };

function NewToolForm() {
  const create = useMutation(api.tools.create);
  const generateUploadUrl = useMutation(api.tools.generateUploadUrl);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(CATEGORIES[0]);
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>("Good");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // I release the preview links when the photos change or the form closes, or the
  // browser would keep every picked photo in memory.
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.preview)), [photos]);

  function pick(files: FileList | null) {
    if (!files) return;
    setError(null);
    const next = [...photos];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_PHOTOS) break;
      if (!TYPES.includes(file.type)) {
        setError("Photos must be JPEG, PNG or WebP.");
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError("Each photo must be 5 MB or smaller.");
        continue;
      }
      next.push({ file, preview: URL.createObjectURL(file) });
    }
    setPhotos(next);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function upload(file: File): Promise<Id<"_storage">> {
    const url = await generateUploadUrl();
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    if (!res.ok) throw new Error("upload failed");
    const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
    return storageId;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const images = await Promise.all(photos.map((p) => upload(p.file)));
      await create({ name, category, condition, description, images });
      setSaved(name.trim());
      setName("");
      setDescription("");
      setPhotos([]);
    } catch (err) {
      setError(err instanceof Error && err.message === "upload failed" ? "A photo didn't upload. Please try again." : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="List a tool" icon={Plus} accent="brand">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1 block text-xs font-semibold text-ink">Photos</span>
          <div className="grid grid-cols-2 gap-3">
            {photos.map((p, i) => (
              <div key={p.preview} className="relative aspect-[4/3] overflow-hidden rounded-xl ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                <img src={p.preview} alt={`Photo ${i + 1} preview`} className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                  className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label={`Remove photo ${i + 1}`}
                >
                  <X className="size-4" />
                </button>
                {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded bg-black/60 px-1.5 text-[10px] font-semibold text-white">Cover</span>}
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-xs font-semibold text-muted hover:border-brand/40 hover:bg-brand-50 hover:text-brand"
              >
                <ImagePlus aria-hidden className="size-6" />
                Add photo {photos.length + 1} of {MAX_PHOTOS}
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept={TYPES.join(",")} multiple className="sr-only" onChange={(e) => pick(e.target.files)} tabIndex={-1} />
          <span className="mt-1 block text-xs text-muted">Up to 2 photos, JPEG, PNG or WebP, 5 MB each. The first one is the cover.</span>
        </div>
        <Field label="Name">
          <input required minLength={3} maxLength={80} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cordless drill" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Condition">
            <select className={inputClass} value={condition} onChange={(e) => setCondition(e.target.value as typeof condition)}>
              {CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Description" hint={`${description.length}/1000. Batteries, attachments, pick-up times.`}>
          <textarea maxLength={1000} rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Anything a borrower should know." />
        </Field>
        <ErrorText message={error} />
        {saved && <p className="rounded-lg bg-ok-50 px-3 py-2 text-sm text-ok">&ldquo;{saved}&rdquo; is now listed.</p>}
        <Button type="submit" disabled={busy} icon={Plus} className="w-full">
          {busy ? "Saving…" : "Add listing"}
        </Button>
      </form>
    </Panel>
  );
}
