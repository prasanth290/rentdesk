import { useBrands, useCategories } from "../../../hooks/useAssets.js";
import { useWizard } from "./wizardContext.js";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">
        {label} {required && <span className="text-coral">*</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function StepDetails() {
  const { draft, patch } = useWizard();
  const { data: brands = [] } = useBrands();
  const { data: categories = [] } = useCategories();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Name" required>
          <input
            className={inputClass}
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="e.g. Basic Foldable Wheelchair"
          />
        </Field>
      </div>

      <Field label="Brand">
        <select className={inputClass} value={draft.brandId} onChange={(e) => patch({ brandId: e.target.value ? Number(e.target.value) : "" })}>
          <option value="">Select brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Category">
        <select
          className={inputClass}
          value={draft.categoryId}
          onChange={(e) => patch({ categoryId: e.target.value ? Number(e.target.value) : "" })}
        >
          <option value="">Select category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Model">
        <input className={inputClass} value={draft.model} onChange={(e) => patch({ model: e.target.value })} />
      </Field>

      <Field label="Barcode">
        <input className={inputClass} value={draft.barcode} onChange={(e) => patch({ barcode: e.target.value })} />
      </Field>

      <div className="sm:col-span-2">
        <Field label="Description">
          <textarea
            className={inputClass}
            rows={3}
            value={draft.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}
