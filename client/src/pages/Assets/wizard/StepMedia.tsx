import { useState } from "react";
import { api } from "../../../lib/api.js";
import { useWizard } from "./wizardContext.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

function CollapsibleSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-black/10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-ink"
      >
        {title}
        <span className="text-muted">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="border-t border-black/10 p-4">{children}</div>}
    </div>
  );
}

export function StepMedia() {
  const { draft, patch } = useWizard();
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);

  function addImageUrl() {
    if (!imageUrlInput.trim()) return;
    patch({ images: [...draft.images, { url: imageUrlInput.trim(), sortOrder: draft.images.length }] });
    setImageUrlInput("");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !draft.id) return;
    setUploading(true);
    try {
      const image = await api.upload<{ url: string; sortOrder: number }>(`/assets/${draft.id}/images`, file);
      patch({ images: [...draft.images, { url: image.url, sortOrder: image.sortOrder }] });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function removeImage(index: number) {
    patch({ images: draft.images.filter((_, i) => i !== index) });
  }

  function addPackageItem() {
    patch({ packageItems: [...draft.packageItems, { name: "", quantity: 1 }] });
  }

  function updatePackageItem(index: number, field: "name" | "quantity", value: string) {
    const items = [...draft.packageItems];
    items[index] = { ...items[index], [field]: field === "quantity" ? Number(value) || 1 : value };
    patch({ packageItems: items });
  }

  function removePackageItem(index: number) {
    patch({ packageItems: draft.packageItems.filter((_, i) => i !== index) });
  }

  function addAssetLink() {
    patch({ assetLinks: [...draft.assetLinks, { label: "", url: "" }] });
  }

  function updateAssetLink(index: number, field: "label" | "url", value: string) {
    const links = [...draft.assetLinks];
    links[index] = { ...links[index], [field]: value };
    patch({ assetLinks: links });
  }

  function removeAssetLink(index: number) {
    patch({ assetLinks: draft.assetLinks.filter((_, i) => i !== index) });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Images</h3>
        <div className="mb-3 flex flex-wrap gap-3">
          {draft.images.map((img, i) => (
            <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg border border-black/10">
              <img src={img.url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeImage(i)}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/60 px-1.5 text-xs text-white"
                aria-label="Remove image"
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className={`${inputClass} flex-1`}
            placeholder="Paste image URL"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
          />
          <button
            type="button"
            onClick={addImageUrl}
            className="rounded-lg border border-primary/40 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5"
          >
            Add URL
          </button>
        </div>
        {draft.id ? (
          <label className="mt-2 block text-sm text-primary">
            <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} disabled={uploading} />
            <span className="cursor-pointer underline">{uploading ? "Uploading…" : "Or upload a file"}</span>
          </label>
        ) : (
          <p className="mt-2 text-xs text-muted">File upload is available after the asset is saved once.</p>
        )}
      </div>

      <CollapsibleSection title="Package items">
        <div className="flex flex-col gap-2">
          {draft.packageItems.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={`${inputClass} flex-1`}
                placeholder="Item name"
                value={item.name}
                onChange={(e) => updatePackageItem(i, "name", e.target.value)}
              />
              <input
                type="number"
                className={`${inputClass} w-24`}
                value={item.quantity}
                onChange={(e) => updatePackageItem(i, "quantity", e.target.value)}
              />
              <button
                type="button"
                onClick={() => removePackageItem(i)}
                className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addPackageItem}
            className="w-fit rounded-lg border border-dashed border-primary/40 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
          >
            + Add item
          </button>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Asset links">
        <div className="flex flex-col gap-2">
          {draft.assetLinks.map((link, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={`${inputClass} w-40`}
                placeholder="Label"
                value={link.label}
                onChange={(e) => updateAssetLink(i, "label", e.target.value)}
              />
              <input
                className={`${inputClass} flex-1`}
                placeholder="URL"
                value={link.url}
                onChange={(e) => updateAssetLink(i, "url", e.target.value)}
              />
              <button
                type="button"
                onClick={() => removeAssetLink(i)}
                className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addAssetLink}
            className="w-fit rounded-lg border border-dashed border-primary/40 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
          >
            + Add link
          </button>
        </div>
      </CollapsibleSection>
    </div>
  );
}
