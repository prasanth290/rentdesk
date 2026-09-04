import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationDTO } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface NotificationFilters {
  read?: boolean;
  category?: "rent" | "payment";
}

interface NotificationListResponse {
  notifications: NotificationDTO[];
  unreadCount: number;
}

export function useNotifications(filters: NotificationFilters, options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: ["notifications", filters],
    queryFn: () => api.get<NotificationListResponse>(`/notifications${buildQuery(filters)}`),
    refetchInterval: options?.refetchInterval,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch<void>(`/notifications/${id}/read`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>("/notifications/read-all"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}
