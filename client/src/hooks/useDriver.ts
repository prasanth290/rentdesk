import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DriverJobDetailDTO, DriverJobDTO, Role } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export type JobScope = "mine" | "all" | "unassigned";

export function useDriverJobs(date: string, scope: JobScope) {
  return useQuery({
    queryKey: ["driver", "jobs", date, scope],
    queryFn: () => api.get<DriverJobDTO[]>(`/driver/jobs${buildQuery({ date, scope })}`),
    // Drivers keep this open all day: pick up jobs the office adds or reassigns.
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useDriverJob(id: string | undefined) {
  return useQuery({
    queryKey: ["driver", "job", id],
    queryFn: () => api.get<DriverJobDetailDTO>(`/driver/jobs/${id}`),
    enabled: !!id,
  });
}

export function useAssignees(enabled = true) {
  return useQuery({
    queryKey: ["driver", "assignees"],
    queryFn: () => api.get<{ id: number; name: string; role: Role }[]>("/driver/assignees"),
    enabled,
    staleTime: 5 * 60_000,
  });
}

function useInvalidateJobs() {
  const qc = useQueryClient();
  return (job: DriverJobDetailDTO) => {
    qc.setQueryData(["driver", "job", job.rentoutId], job);
    qc.invalidateQueries({ queryKey: ["driver", "jobs"] });
    qc.invalidateQueries({ queryKey: ["rentouts"] });
    qc.invalidateQueries({ queryKey: ["rentout", job.rentoutId] });
    qc.invalidateQueries({ queryKey: ["payments"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
}

export function useCompleteHandover(id: string, kind: "delivery" | "pickup") {
  const done = useInvalidateJobs();
  return useMutation({
    mutationFn: (form: FormData) => api.form<DriverJobDetailDTO>(`/driver/jobs/${id}/${kind === "delivery" ? "deliver" : "pickup"}`, form),
    onSuccess: done,
  });
}

export function useAssignDriver(id: string) {
  const done = useInvalidateJobs();
  return useMutation({
    mutationFn: (driverId: number | null) => api.patch<DriverJobDetailDTO>(`/driver/jobs/${id}/driver`, { driverId }),
    onSuccess: done,
  });
}
