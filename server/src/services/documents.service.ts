import { prisma } from "../lib/prisma.js";

export async function listDocuments(rentoutId: string) {
  return prisma.rentoutDocument.findMany({ where: { rentoutId }, orderBy: { uploadedAt: "desc" } });
}

export async function addDocument(rentoutId: string, url: string, filename: string) {
  return prisma.rentoutDocument.create({ data: { rentoutId, url, filename } });
}

export async function deleteDocument(documentId: number) {
  await prisma.rentoutDocument.delete({ where: { id: documentId } });
}
