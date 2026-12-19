import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { todayInKolkata, type RecordType, type TaskDTO, type TaskPriority, type TaskStatus } from "@aeoncare/shared";
import type { Prisma } from "@prisma/client";

const taskInclude = {
  assignedTo: true,
  rentout: { select: { type: true, customer: { select: { name: true } } } },
} satisfies Prisma.TaskInclude;
type TaskRow = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

function toDTO(t: TaskRow): TaskDTO {
  const today = todayInKolkata();
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status as TaskStatus,
    priority: t.priority as TaskPriority,
    dueDate: day(t.dueDate),
    assignedToId: t.assignedToId,
    assignedToName: t.assignedTo?.name ?? null,
    rentoutId: t.rentoutId,
    rentoutType: (t.rentout?.type as RecordType | undefined) ?? null,
    customerName: t.rentout?.customer.name ?? null,
    branchId: t.branchId,
    completedAt: t.completedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    overdue: t.status !== "done" && !!t.dueDate && t.dueDate < today,
  };
}

export interface TaskFilters {
  status?: TaskStatus[];
  assignedToId?: number;
  branchId?: number;
  rentoutId?: string;
  from?: string;
  to?: string;
  q?: string;
}

export async function listTasks(f: TaskFilters): Promise<TaskDTO[]> {
  const rows = await prisma.task.findMany({
    where: {
      ...(f.status?.length ? { status: { in: f.status } } : {}),
      ...(f.assignedToId ? { assignedToId: f.assignedToId } : {}),
      // Tasks without a branch show in every branch.
      ...(f.branchId ? { OR: [{ branchId: f.branchId }, { branchId: null }] } : {}),
      ...(f.rentoutId ? { rentoutId: f.rentoutId } : {}),
      ...(f.from || f.to
        ? {
            dueDate: {
              ...(f.from ? { gte: new Date(`${f.from}T00:00:00.000Z`) } : {}),
              ...(f.to ? { lte: new Date(`${f.to}T00:00:00.000Z`) } : {}),
            },
          }
        : {}),
      ...(f.q ? { AND: [{ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }, { rentoutId: { contains: f.q, mode: "insensitive" } }] }] } : {}),
    },
    include: taskInclude,
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "desc" }],
  });
  return rows.map(toDTO);
}

export interface TaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  assignedToId?: number | null;
  rentoutId?: string | null;
  branchId?: number | null;
}

async function checkRentout(rentoutId: string | null | undefined) {
  if (!rentoutId) return;
  const r = await prisma.rentout.findUnique({ where: { id: rentoutId }, select: { id: true } });
  if (!r) throw new HttpError(400, `Order ${rentoutId} doesn't exist`);
}

const toDate = (s: string | null | undefined) => (s ? new Date(`${s.slice(0, 10)}T00:00:00.000Z`) : null);

export async function createTask(input: TaskInput): Promise<TaskDTO> {
  await checkRentout(input.rentoutId);
  const t = await prisma.task.create({
    data: {
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? "todo",
      priority: input.priority ?? "medium",
      dueDate: toDate(input.dueDate),
      assignedToId: input.assignedToId ?? null,
      rentoutId: input.rentoutId || null,
      branchId: input.branchId ?? null,
      completedAt: input.status === "done" ? new Date() : null,
    },
    include: taskInclude,
  });
  return toDTO(t);
}

export async function updateTask(id: number, input: Partial<TaskInput>): Promise<TaskDTO> {
  const before = await prisma.task.findUnique({ where: { id } });
  if (!before) throw new HttpError(404, "Task not found");
  if (input.rentoutId !== undefined) await checkRentout(input.rentoutId);
  const t = await prisma.task.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.dueDate !== undefined ? { dueDate: toDate(input.dueDate) } : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
      ...(input.rentoutId !== undefined ? { rentoutId: input.rentoutId || null } : {}),
      ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
      ...(input.status !== undefined
        ? { status: input.status, completedAt: input.status === "done" ? (before.completedAt ?? new Date()) : null }
        : {}),
    },
    include: taskInclude,
  });
  return toDTO(t);
}

export async function deleteTask(id: number): Promise<void> {
  const found = await prisma.task.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw new HttpError(404, "Task not found");
  await prisma.task.delete({ where: { id } });
}
