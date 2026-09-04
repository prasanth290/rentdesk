import { useRef } from "react";
import type { RentoutDTO } from "@aeoncare/shared";
import { formatDDMMYYYY } from "@aeoncare/shared";
import { useDeleteDocument, useRentoutDocuments, useUploadDocument } from "../../../hooks/useRentouts.js";

export function DocumentsTab({ rentout }: { rentout: RentoutDTO }) {
  const { data: documents = [], isLoading } = useRentoutDocuments(rentout.id);
  const uploadDocument = useUploadDocument(rentout.id);
  const deleteDocument = useDeleteDocument(rentout.id);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadDocument.mutateAsync(file);
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <input ref={fileInput} type="file" onChange={handleFile} className="text-sm" />
        {uploadDocument.isPending && <p className="mt-1 text-xs text-muted">Uploading…</p>}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-muted">No documents uploaded yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between rounded-lg border border-black/5 px-3 py-2 text-sm">
              <a href={doc.url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                {doc.filename}
              </a>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted">{formatDDMMYYYY(doc.uploadedAt)}</span>
                <button
                  type="button"
                  onClick={() => deleteDocument.mutate(doc.id)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
