import { useState } from "react";
import type { AssetDTO } from "@aeoncare/shared";
import { toBasisPoints, toCents } from "@aeoncare/shared";
import { useCreateAsset, useUpdateAsset } from "../../../hooks/useAssets.js";
import { WizardProvider, useWizard, draftFromAsset, EMPTY_DRAFT, type WizardDraft } from "./wizardContext.js";
import { StepDetails } from "./StepDetails.js";
import { StepPricing } from "./StepPricing.js";
import { StepStock } from "./StepStock.js";
import { StepMedia } from "./StepMedia.js";

const STEPS = ["Details", "Pricing", "Stock & branch", "Media & links"];

function toPayload(draft: WizardDraft) {
  return {
    name: draft.name,
    barcode: draft.barcode || null,
    purchasePriceCents: draft.purchasePrice ? toCents(Number(draft.purchasePrice)) : null,
    purchaseDate: draft.purchaseDate || null,
    unit: draft.unit || null,
    description: draft.description || null,
    brandId: draft.brandId === "" ? null : draft.brandId,
    model: draft.model || null,
    categoryId: draft.categoryId === "" ? null : draft.categoryId,
    hsnCode: draft.hsnCode || null,
    depositCents: draft.deposit ? toCents(Number(draft.deposit)) : null,
    gstPercentBasisPoints: toBasisPoints(draft.gstPercent),
    discountType: draft.discountType || null,
    discountValue: !draft.discountType || !draft.discountValue
      ? null
      : draft.discountType === "PERCENT"
        ? toBasisPoints(Number(draft.discountValue))
        : toCents(Number(draft.discountValue)),
    noInventoryTracking: draft.noInventoryTracking,
    enableSerialNumber: draft.enableSerialNumber,
    images: draft.images,
    calculationMethods: draft.calculationMethods.map((m) => ({
      method: m.method,
      priceCents: toCents(m.price),
      priceWithGstCents: toCents(m.priceWithGst),
    })),
    packageItems: draft.packageItems,
    assetLinks: draft.assetLinks,
    stocks: draft.stocks,
  };
}

function WizardBody({ onClose, onSaved }: { onClose: () => void; onSaved: (createAnother: boolean) => void }) {
  const { draft, step, setStep, patch } = useWizard();
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const [error, setError] = useState<string | null>(null);

  const isLastStep = step === STEPS.length - 1;
  const isEdit = draft.id != null;
  const pending = createAsset.isPending || updateAsset.isPending;

  async function save(createAnother: boolean) {
    setError(null);
    if (!draft.name.trim()) {
      setStep(0);
      setError("Name is required.");
      return;
    }
    try {
      const payload = toPayload(draft);
      if (isEdit) {
        const updated = await updateAsset.mutateAsync({ id: draft.id!, payload });
        patch({ id: updated.id });
      } else {
        const created = await createAsset.mutateAsync(payload);
        patch({ id: created.id });
      }
      onSaved(createAnother);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl bg-surface shadow-xl">
      <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
        <h2 className="font-heading text-lg font-semibold text-ink">{isEdit ? "Edit asset" : "New asset"}</h2>
        <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-muted hover:bg-background" aria-label="Close">
          ×
        </button>
      </div>

      <div className="flex gap-1 border-b border-black/5 px-6 py-3">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i)}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
              i === step ? "bg-primary text-white" : i < step ? "bg-primary/10 text-primary" : "bg-background text-muted"
            }`}
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {step === 0 && <StepDetails />}
        {step === 1 && <StepPricing />}
        {step === 2 && <StepStock />}
        {step === 3 && <StepMedia />}
        {error && <p className="mt-4 text-sm text-coral">{error}</p>}
      </div>

      <div className="flex items-center justify-between border-t border-black/5 px-6 py-4">
        <button
          type="button"
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
          className="rounded-lg px-4 py-2 text-sm font-medium text-ink disabled:opacity-40"
        >
          Back
        </button>
        <div className="flex gap-2">
          {!isLastStep && (
            <button
              type="button"
              onClick={() => setStep(Math.min(STEPS.length - 1, step + 1))}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
              Next
            </button>
          )}
          {isLastStep && (
            <>
              {!isEdit && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => save(true)}
                  className="rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary/5 disabled:opacity-50"
                >
                  Save and create new
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => save(false)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                Save
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function AssetWizard({ asset, onClose }: { asset?: AssetDTO; onClose: () => void }) {
  const [key, setKey] = useState(0);
  const [initial, setInitial] = useState<WizardDraft>(() => (asset ? draftFromAsset(asset) : EMPTY_DRAFT));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <WizardProvider key={key} initialDraft={initial}>
        <WizardBody
          onClose={onClose}
          onSaved={(createAnother) => {
            if (createAnother) {
              setInitial(EMPTY_DRAFT);
              setKey((k) => k + 1);
            } else {
              onClose();
            }
          }}
        />
      </WizardProvider>
    </div>
  );
}
