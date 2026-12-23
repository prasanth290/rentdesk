import type { Request, Response, NextFunction } from "express";
import { storeFile } from "../lib/storage.js";
import { prisma } from "../lib/prisma.js";
import { assetInclude, getOutByAssetForRange, listAvailableAssets, toAssetDTO } from "../services/assets.service.js";
import { assetInputSchema, assetQuerySchema, availableAssetsQuerySchema } from "../schemas/asset.schema.js";

export async function listAssets(req: Request, res: Response, next: NextFunction) {
  try {
    const query = assetQuerySchema.parse(req.query);

    const assets = await prisma.asset.findMany({
      where: {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" } },
                { barcode: { contains: query.search, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(query.branchId ? { stocks: { some: { branchId: query.branchId } } } : {}),
      },
      ...assetInclude,
      orderBy: { name: "asc" },
    });

    const outByAsset = await getOutByAssetForRange(query.branchId);
    let dtos = assets.map((a) => toAssetDTO(a, outByAsset, query.branchId));

    if (query.availability === "available") dtos = dtos.filter((a) => a.availableQuantity > 0);
    if (query.availability === "full") dtos = dtos.filter((a) => a.availableQuantity === 0);

    res.json(dtos);
  } catch (err) {
    next(err);
  }
}

export async function listAvailable(req: Request, res: Response, next: NextFunction) {
  try {
    const query = availableAssetsQuerySchema.parse(req.query);
    const results = await listAvailableAssets({
      branchId: query.branchId,
      rentFrom: new Date(query.rentFrom),
      rentTo: new Date(query.rentTo),
      categoryId: query.categoryId,
    });
    res.json(results);
  } catch (err) {
    next(err);
  }
}

export async function getAsset(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const asset = await prisma.asset.findUnique({ where: { id }, ...assetInclude });
    if (!asset) return res.status(404).json({ error: "Asset not found" });
    const outByAsset = await getOutByAssetForRange();
    res.json(toAssetDTO(asset, outByAsset));
  } catch (err) {
    next(err);
  }
}

/** Non-empty attribute values, one per attribute. */
function attributeRows(list: { attributeId: number; value: string }[]) {
  const seen = new Set<number>();
  return list.filter((a) => a.value && !seen.has(a.attributeId) && seen.add(a.attributeId)).map((a) => ({ attributeId: a.attributeId, value: a.value }));
}

export async function createAsset(req: Request, res: Response, next: NextFunction) {
  try {
    const input = assetInputSchema.parse(req.body);

    const created = await prisma.asset.create({
      data: {
        name: input.name,
        barcode: input.barcode ?? null,
        purchasePriceCents: input.purchasePriceCents ?? null,
        purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : null,
        unit: input.unit ?? null,
        description: input.description ?? null,
        brandId: input.brandId ?? null,
        model: input.model ?? null,
        categoryId: input.categoryId ?? null,
        hsnCode: input.hsnCode ?? null,
        depositCents: input.depositCents ?? null,
        gstPercentBasisPoints: input.gstPercentBasisPoints,
        discountType: input.discountType ?? null,
        discountValue: input.discountValue ?? null,
        noInventoryTracking: input.noInventoryTracking,
        enableSerialNumber: input.enableSerialNumber,
        images: { create: input.images },
        calculationMethods: { create: input.calculationMethods },
        packageItems: { create: input.packageItems },
        assetLinks: { create: input.assetLinks },
        stocks: { create: input.stocks },
        attributeValues: { create: attributeRows(input.attributes) },
      },
      ...assetInclude,
    });

    const outByAsset = await getOutByAssetForRange();
    res.status(201).json(toAssetDTO(created, outByAsset));
  } catch (err) {
    next(err);
  }
}

export async function updateAsset(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const input = assetInputSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.calculationMethod.deleteMany({ where: { assetId: id } });
      await tx.packageItem.deleteMany({ where: { assetId: id } });
      await tx.assetLink.deleteMany({ where: { assetId: id } });
      await tx.stock.deleteMany({ where: { assetId: id } });
      await tx.assetAttributeValue.deleteMany({ where: { assetId: id } });
      // Photos removed on the edit page (uploads are added separately, after this save).
      if (Array.isArray(req.body?.images)) await tx.assetImage.deleteMany({ where: { assetId: id, url: { notIn: input.images.map((i) => i.url) } } });

      return tx.asset.update({
        where: { id },
        data: {
          name: input.name,
          barcode: input.barcode ?? null,
          purchasePriceCents: input.purchasePriceCents ?? null,
          purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : null,
          unit: input.unit ?? null,
          description: input.description ?? null,
          brandId: input.brandId ?? null,
          model: input.model ?? null,
          categoryId: input.categoryId ?? null,
          hsnCode: input.hsnCode ?? null,
          depositCents: input.depositCents ?? null,
          gstPercentBasisPoints: input.gstPercentBasisPoints,
          discountType: input.discountType ?? null,
          discountValue: input.discountValue ?? null,
          noInventoryTracking: input.noInventoryTracking,
          enableSerialNumber: input.enableSerialNumber,
          calculationMethods: { create: input.calculationMethods },
          packageItems: { create: input.packageItems },
          assetLinks: { create: input.assetLinks },
          stocks: { create: input.stocks },
          attributeValues: { create: attributeRows(input.attributes) },
        },
        ...assetInclude,
      });
    });

    const outByAsset = await getOutByAssetForRange();
    res.json(toAssetDTO(updated, outByAsset));
  } catch (err) {
    next(err);
  }
}

export async function deleteAsset(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    await prisma.asset.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function uploadImage(req: Request, res: Response, next: NextFunction) {
  try {
    const assetId = Number(req.params.id);
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });

    const count = await prisma.assetImage.count({ where: { assetId } });
    const url = await storeFile(file, "assets");
    const image = await prisma.assetImage.create({
      data: { assetId, url, sortOrder: count },
    });
    res.status(201).json(image);
  } catch (err) {
    next(err);
  }
}

export async function deleteImage(req: Request, res: Response, next: NextFunction) {
  try {
    const imageId = Number(req.params.imageId);
    await prisma.assetImage.delete({ where: { id: imageId } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
