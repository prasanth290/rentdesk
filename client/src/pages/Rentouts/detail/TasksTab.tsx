import { useState } from "react";
import clsx from "clsx";
import { formatDDMMYYYY, type RentoutDTO, type TaskDTO } from "@aeoncare/shared";
import { btn } from "../../../components/form/Float.js";
import { useAuth } from "../../../state/authStore.js";
import { useTasks, useUpdateTask } from "../../../hooks/useTasks.js";
import { STATUS_LABEL, TaskFormModal } from "../../Tasks/TasksPage.js";

/** Follow-ups for this order: call back, collect the balance, pick up early… */
export function TasksTab({ rentout }: { rentout: RentoutDTO }) {
  const { can } = useAuth();
  const { data: tasks = [], isLoading } = useTasks({ rentoutId: rentout.id });
  const update = useUpdateTask();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<TaskDTO | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center">
        <p className="text-sm text-muted">Reminders and follow-ups linked to {rentout.id}. They also show in Tasks and on the calendar.</p>
        {can("rentals.edit") ? (
          <button type="button" onClick={() => setCreating(true)} className={clsx(btn.primary, "ml-auto")}>
            + Add task
          </button>
        ) : null}
      </div>
      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !tasks.length ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">No tasks for this order yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line text-sm">
          {tasks.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <input
                type="checkbox"
                aria-label={`Mark "${t.title}" done`}
                checked={t.status === "done"}
                onChange={(e) => update.mutate({ id: t.id, status: e.target.checked ? "done" : "todo" })}
                className="h-4 w-4 accent-primary"
              />
              <button type="button" onClick={() => setEditing(t)} className={clsx("min-w-0 flex-1 text-left font-medium", t.status === "done" ? "text-muted line-through" : "text-ink")}>
                {t.title}
              </button>
              <span className="text-xs text-muted">{STATUS_LABEL[t.status]}</span>
              {t.dueDate ? <span className={clsx("text-xs", t.overdue ? "font-semibold text-coral" : "text-muted")}>Due {formatDDMMYYYY(t.dueDate)}</span> : null}
              {t.assignedToName ? <span className="text-xs text-muted">{t.assignedToName}</span> : null}
            </li>
          ))}
        </ul>
      )}
      {creating ? <TaskFormModal defaults={{ rentoutId: rentout.id }} onClose={() => setCreating(false)} /> : null}
      {editing ? <TaskFormModal task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
