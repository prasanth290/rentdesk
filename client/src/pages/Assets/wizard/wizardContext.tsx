import React, { createContext, useContext, useReducer } from "react";
import type {
  AssetDTO,
  AssetLinkDTO,
  CalcMethodType,
  DiscountType,
  PackageItemDTO,
} from "@aeoncare/shared";
import { fromBasisPoints, fromCents } from "@aeoncare/shared";

export interface StockDraft {
  branchId: number;
  quantity: number;
  underMaintenance: number;
}

/** Rupee-space draft counterpart of CalculationMethodDTO (which is cents-based on the wire). */
export interface DraftCalculationMethod {
  method: CalcMethodType;
  price: number;
  priceWithGst: number;
}

export interface WizardDraft {
  id?: number;
  name: string;
  barcode: string;
  purchasePrice: string;
  purchaseDate: string;
  unit: string;
  description: string;
  brandId: number | "";
  model: string;
  categoryId: number | "";
  hsnCode: string;
  deposit: string;
  gstPercent: number;
  discountType: DiscountType | "";
  discountValue: string;
  noInventoryTracking: boolean;
  enableSerialNumber: boolean;
  calculationMethods: DraftCalculationMethod[];
  stocks: StockDraft[];
  images: { url: string; sortOrder: number }[];
  packageItems: PackageItemDTO[];
  assetLinks: AssetLinkDTO[];
}

export const EMPTY_DRAFT: WizardDraft = {
  name: "",
  barcode: "",
  purchasePrice: "",
  purchaseDate: "",
  unit: "Piece",
  description: "",
  brandId: "",
  model: "",
  categoryId: "",
  hsnCode: "",
  deposit: "",
  gstPercent: 18,
  discountType: "",
  discountValue: "",
  noInventoryTracking: false,
  enableSerialNumber: false,
  calculationMethods: [],
  stocks: [],
  images: [],
  packageItems: [],
  assetLinks: [],
};

export function draftFromAsset(asset: AssetDTO): WizardDraft {
  return {
    id: asset.id,
    name: asset.name,
    barcode: asset.barcode ?? "",
    purchasePrice: asset.purchasePriceCents != null ? fromCents(asset.purchasePriceCents).toString() : "",
    purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : "",
    unit: asset.unit ?? "Piece",
    description: asset.description ?? "",
    brandId: asset.brandId ?? "",
    model: asset.model ?? "",
    categoryId: asset.categoryId ?? "",
    hsnCode: asset.hsnCode ?? "",
    deposit: asset.depositCents != null ? fromCents(asset.depositCents).toString() : "",
    gstPercent: fromBasisPoints(asset.gstPercentBasisPoints),
    discountType: asset.discountType ?? "",
    discountValue:
      asset.discountValue == null
        ? ""
        : asset.discountType === "PERCENT"
          ? fromBasisPoints(asset.discountValue).toString()
          : fromCents(asset.discountValue).toString(),
    noInventoryTracking: asset.noInventoryTracking,
    enableSerialNumber: asset.enableSerialNumber,
    calculationMethods: asset.calculationMethods.map((m) => ({
      method: m.method,
      price: fromCents(m.priceCents),
      priceWithGst: fromCents(m.priceWithGstCents),
    })),
    stocks: asset.stocks.map((s) => ({ branchId: s.branchId, quantity: s.quantity, underMaintenance: 0 })),
    images: asset.images.map((i) => ({ url: i.url, sortOrder: i.sortOrder })),
    packageItems: asset.packageItems,
    assetLinks: asset.assetLinks,
  };
}

type Action = { type: "PATCH"; patch: Partial<WizardDraft> } | { type: "RESET"; draft: WizardDraft };

function reducer(state: WizardDraft, action: Action): WizardDraft {
  switch (action.type) {
    case "PATCH":
      return { ...state, ...action.patch };
    case "RESET":
      return action.draft;
    default:
      return state;
  }
}

interface WizardContextValue {
  draft: WizardDraft;
  patch: (patch: Partial<WizardDraft>) => void;
  reset: (draft?: WizardDraft) => void;
  step: number;
  setStep: (step: number) => void;
}

const WizardContext = createContext<WizardContextValue | undefined>(undefined);

export function WizardProvider({
  initialDraft,
  children,
}: {
  initialDraft: WizardDraft;
  children: React.ReactNode;
}) {
  const [draft, dispatch] = useReducer(reducer, initialDraft);
  const [step, setStep] = React.useState(0);

  const value: WizardContextValue = {
    draft,
    patch: (patch) => dispatch({ type: "PATCH", patch }),
    reset: (d) => dispatch({ type: "RESET", draft: d ?? EMPTY_DRAFT }),
    step,
    setStep,
  };

  return <WizardContext.Provider value={value}>{children}</WizardContext.Provider>;
}

export function useWizard(): WizardContextValue {
  const ctx = useContext(WizardContext);
  if (!ctx) throw new Error("useWizard must be used within WizardProvider");
  return ctx;
}
