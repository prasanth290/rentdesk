import { Router } from "express";
import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@aeoncare/shared";
import { createTask, deleteTask, listTasks, updateTask } from "../services/tasks.service.js";

const router = Router();

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Use YYYY-MM-DD");
const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().max(4000).nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: ymd.nullable().optional(),
  assignedToId: z.number().int().positive().nullable().optional(),
  rentoutId: z.string().trim().max(30).nullable().optional(),
  branchId: z.number().int().positive().nullable().optional(),
});

const querySchema = z.object({
  status: z.union([z.enum(TASK_STATUSES), z.array(z.enum(TASK_STATUSES))]).optional(),
  assignedToId: z.coerce.number().int().positive().optional(),
  branchId: z.coerce.number().int().positive().optional(),
  rentoutId: z.string().optional(),
  from: ymd.optional(),
  to: ymd.optional(),
  q: z.string().optional(),
});

router.get("/", async (req, res, next) => {
  try {
    const q = querySchema.parse(req.query);
    res.json(await listTasks({ ...q, status: q.status === undefined ? undefined : ([] as typeof TASK_STATUSES[number][]).concat(q.status) }));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    res.status(201).json(await createTask(taskSchema.parse(req.body)));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    res.json(await updateTask(Number(req.params.id), taskSchema.partial().parse(req.body)));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await deleteTask(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
