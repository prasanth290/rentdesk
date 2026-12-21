import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { addDays, format } from "date-fns";
import { TASK_PRIORITIES, TASK_STATUSES, type TaskDTO, type TaskPriority, type TaskStatus } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { Modal } from "../../components/Modal.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { FloatInput, FloatSelect, FloatTextarea, btn } from "../../components/form/Float.js";
import { useBranch } from "../../state/branchStore.js";
import { useUsers } from "../../hooks/useAssets.js";
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from "../../hooks/useTasks.js";

export const STATUS_LABEL: Record<TaskStatus, string> = { todo: "To do", in_progress: "In progress", done: "Done" };
const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: "bg-[#FDE8EA] text-[#C0392B]",
  medium: "bg-[#FEF3C7] text-[#B45309]",
  low: "bg-slate-100 text-slate-600",
};

type View = "open" | TaskStatus | "all";
const VIEWS: { id: View; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
  { id: "all", label: "All" },
];

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const nice = (s: string) => format(new Date(`${s}T00:00:00`), "EEE, d MMM");

export function TaskFormModal({ task, defaults, onClose }: { task?: TaskDTO; defaults?: { rentoutId?: string; dueDate?: string }; onClose: () => void }) {
  const { data: users = [] } = useUsers();
  const { selectedBranchId } = useBranch();
  const create = useCreateTask();
  const update = useUpdateTask();
  const del = useDeleteTask();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? defaults?.dueDate ?? ymd(new Date()));
  const [assignedToId, setAssignedToId] = useState<number | "">(task?.assignedToId ?? "");
  const [rentoutId, setRentoutId] = useState(task?.rentoutId ?? defaults?.rentoutId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    setError(null);
    if (!title.trim()) return setError("Give the task a title.");
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      dueDate: dueDate || null,
      assignedToId: assignedToId === "" ? null : assignedToId,
      rentoutId: rentoutId.trim().toUpperCase() || null,
    };
    try {
      if (task) await update.mutateAsync({ id: task.id, ...payload });
      else await create.mutateAsync({ ...payload, branchId: selectedBranchId ?? null });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the task.");
    }
  }

  return (
    <Modal title={task ? "Edit task" : "New task"} onClose={onClose}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 pt-2">
        <FloatInput label="Title" required autoFocus className="col-span-2" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <FloatTextarea label="Details" className="col-span-2" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        <FloatInput label="Due date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <FloatSelect label="Assigned to" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value ? Number(e.target.value) : "")}>
          <option value="" />
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </FloatSelect>
        <FloatSelect label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p} className="capitalize">
              {p[0].toUpperCase() + p.slice(1)}
            </option>
          ))}
        </FloatSelect>
        <FloatSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </FloatSelect>
        <FloatInput label="Linked order (e.g. R100012)" className="col-span-2" value={rentoutId} onChange={(e) => setRentoutId(e.target.value)} />
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <div className="mt-5 flex items-center gap-2">
        {task ? (
          <button type="button" onClick={() => setConfirmDelete(true)} className="rounded-lg px-3 py-2 text-sm font-semibold text-coral hover:bg-coral/10">
            Delete
          </button>
        ) : null}
        <button type="button" onClick={onClose} className={`${btn.ghost} ml-auto`}>
          Cancel
        </button>
        <button type="button" onClick={save} disabled={create.isPending || update.isPending} className={btn.primary}>
          {task ? "Save" : "Create task"}
        </button>
      </div>
      {confirmDelete && task ? (
        <ConfirmDialog
          title="Delete this task?"
          message={`"${task.title}" will be removed. This can't be undone.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await del.mutateAsync(task.id);
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}

function TaskRow({ t, onEdit }: { t: TaskDTO; onEdit: () => void }) {
  const update = useUpdateTask();
  const done = t.status === "done";
  return (
    <li className="group flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0 hover:bg-slate-50">
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 accent-[#2FB344]"
        aria-label={done ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
        checked={done}
        onChange={() => update.mutate({ id: t.id, status: done ? "todo" : "done" })}
      />
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className={clsx("block truncate text-sm font-semibold", done ? "text-muted line-through" : "text-ink")}>{t.title}</span>
        {t.description ? <span className="block truncate text-xs text-muted">{t.description}</span> : null}
      </button>
      {t.rentoutId ? (
        <Link to={`/${t.rentoutType === "quotation" ? "quotations" : "rentouts"}/${t.rentoutId}`} className="shrink-0 text-xs font-semibold text-primary hover:underline" title={t.customerName ?? undefined}>
          {t.rentoutId}
          {t.customerName ? <span className="font-normal text-muted"> · {t.customerName}</span> : null}
        </Link>
      ) : null}
      <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", PRIORITY_STYLE[t.priority])}>{t.priority}</span>
      <span className="w-28 shrink-0 truncate text-xs text-slate-600">{t.assignedToName ?? <span className="text-slate-400">Unassigned</span>}</span>
      <span className={clsx("num w-24 shrink-0 text-right text-xs", t.overdue ? "font-bold text-coral" : "text-slate-600")}>{t.dueDate ? nice(t.dueDate) : "—"}</span>
      <select
        aria-label="Status"
        value={t.status}
        onChange={(e) => update.mutate({ id: t.id, status: e.target.value as TaskStatus })}
        className="h-8 w-28 shrink-0 rounded-md border border-line bg-surface px-2 text-xs"
      >
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
    </li>
  );
}

export function TasksPage() {
  const [params] = useSearchParams();
  const { selectedBranchId } = useBranch();
  const { data: users = [] } = useUsers();
  const [view, setView] = useState<View>("open");
  const [q, setQ] = useState("");
  const [assignedToId, setAssignedToId] = useState<number | "">("");
  const [editing, setEditing] = useState<TaskDTO | null>(null);
  const [creating, setCreating] = useState(params.get("new") === "1");

  const status: TaskStatus[] | undefined = view === "open" ? ["todo", "in_progress"] : view === "all" ? undefined : [view];
  const { data: tasks = [], isLoading } = useTasks({ status, q: q || undefined, assignedToId: assignedToId || undefined, branchId: selectedBranchId });

  const groups = useMemo(() => {
    const today = ymd(new Date());
    const weekEnd = ymd(addDays(new Date(), 7));
    const g: { title: string; tone?: string; items: TaskDTO[] }[] = [
      { title: "Overdue", tone: "text-coral", items: [] },
      { title: "Today", items: [] },
      { title: "Next 7 days", items: [] },
      { title: "Later", items: [] },
      { title: "No due date", items: [] },
      { title: "Done", items: [] },
    ];
    for (const t of tasks) {
      if (t.status === "done") g[5].items.push(t);
      else if (!t.dueDate) g[4].items.push(t);
      else if (t.dueDate < today) g[0].items.push(t);
      else if (t.dueDate === today) g[1].items.push(t);
      else if (t.dueDate <= weekEnd) g[2].items.push(t);
      else g[3].items.push(t);
    }
    return g.filter((x) => x.items.length);
  }, [tasks]);

  return (
    <>
      <Header title="Tasks" subtitle="Follow-ups, pickups and reminders for the team" />
      <div className="mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
          <span className="text-base leading-none">+</span> Task
        </button>
        <FloatInput label="Search tasks or order number" type="search" className="w-full sm:w-72" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex overflow-hidden rounded-md border border-line">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" onClick={() => setView(v.id)} className={clsx("px-3 py-2 text-sm font-semibold", view === v.id ? "bg-primary text-white" : "text-ink hover:bg-background")}>
              {v.label}
            </button>
          ))}
        </div>
        <FloatSelect alwaysFloat label="Assigned to" className="w-48" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value ? Number(e.target.value) : "")}>
          <option value="">Everyone</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </FloatSelect>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading tasks…</p>
      ) : groups.length === 0 ? (
        <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">{q || assignedToId ? "No tasks match these filters." : view === "done" ? "Nothing finished yet." : "No open tasks — all caught up."}</p>
          <button type="button" onClick={() => setCreating(true)} className="mt-3 text-sm font-semibold text-primary hover:underline">
            + Add a task
          </button>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="mx-3 mt-3 overflow-hidden rounded-xl border border-line bg-surface">
            <h2 className={clsx("border-b border-line bg-tablehead px-4 py-2 text-xs font-bold uppercase tracking-wide", g.tone ?? "text-slate-600")}>
              {g.title} <span className="font-semibold text-muted">({g.items.length})</span>
            </h2>
            <ul>
              {g.items.map((t) => (
                <TaskRow key={t.id} t={t} onEdit={() => setEditing(t)} />
              ))}
            </ul>
          </section>
        ))
      )}

      {creating ? <TaskFormModal defaults={{ rentoutId: params.get("rentout") ?? undefined }} onClose={() => setCreating(false)} /> : null}
      {editing ? <TaskFormModal task={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
