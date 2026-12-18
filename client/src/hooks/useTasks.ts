import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TaskDTO, TaskPriority, TaskStatus } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface TaskFilters {
  status?: TaskStatus[];
  assignedToId?: number;
  branchId?: number;
  rentoutId?: string;
  from?: string;
  to?: string;
  q?: string;
}

export function useTasks(filters: TaskFilters, enabled = true) {
  return useQuery({
    queryKey: ["tasks", filters],
    queryFn: () => api.get<TaskDTO[]>(`/tasks${buildQuery(filters)}`),
    enabled,
  });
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

function useInvalidateTasks() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["tasks"] });
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({ mutationFn: (t: TaskInput) => api.post<TaskDTO>("/tasks", t), onSuccess: invalidate });
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, ...patch }: Partial<TaskInput> & { id: number }) => api.patch<TaskDTO>(`/tasks/${id}`, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({ mutationFn: (id: number) => api.delete<void>(`/tasks/${id}`), onSuccess: invalidate });
}
