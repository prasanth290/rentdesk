import { useBranch } from "../../state/branchStore.js";

export function BranchSelector() {
  const { branches, selectedBranchId, setSelectedBranchId } = useBranch();

  return (
    <select
      aria-label="Branch"
      value={selectedBranchId ?? ""}
      onChange={(e) => setSelectedBranchId(e.target.value ? Number(e.target.value) : undefined)}
      className="rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm font-medium text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
    >
      <option value="">All branches</option>
      {branches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  );
}
