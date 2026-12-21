import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AlertSettings, AlertSettingsResponse, EmailEvent, EmailLogDTO, EmailTemplateDTO } from "@aeoncare/shared";
import { api } from "../lib/api.js";

const SETTINGS = ["settings", "alerts"];
const TEMPLATES = ["settings", "email-templates"];

export function useAlertSettings() {
  return useQuery({ queryKey: SETTINGS, queryFn: () => api.get<AlertSettingsResponse>("/settings/alerts") });
}

export function useSaveAlertSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: AlertSettings) => api.put<AlertSettingsResponse>("/settings/alerts", s),
    onSuccess: (data) => qc.setQueryData(SETTINGS, data),
  });
}

export function useEmailTemplates() {
  return useQuery({ queryKey: TEMPLATES, queryFn: () => api.get<EmailTemplateDTO[]>("/settings/email-templates") });
}

export function useSaveTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ event, subject, body }: { event: EmailEvent; subject: string; body: string }) => api.put<EmailTemplateDTO>(`/settings/email-templates/${event}`, { subject, body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TEMPLATES }),
  });
}

export function useResetTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (event: EmailEvent) => api.delete<EmailTemplateDTO>(`/settings/email-templates/${event}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: TEMPLATES }),
  });
}

export function useTestTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ event, subject, body }: { event: EmailEvent; subject: string; body: string }) => api.post<EmailLogDTO>(`/settings/email-templates/${event}/test`, { subject, body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["email-log"] }),
  });
}

export function useEmailLog() {
  return useQuery({ queryKey: ["email-log"], queryFn: () => api.get<EmailLogDTO[]>("/settings/email-log") });
}

export function useOrderEmails(rentoutId: string) {
  return useQuery({ queryKey: ["email-log", rentoutId], queryFn: () => api.get<EmailLogDTO[]>(`/rentouts/${rentoutId}/emails`) });
}

export function useEmailPreview(rentoutId: string, event: EmailEvent | null) {
  return useQuery({
    queryKey: ["email-preview", rentoutId, event],
    queryFn: () => api.get<{ to: string; subject: string; body: string }>(`/rentouts/${rentoutId}/email-preview?event=${event}`),
    enabled: !!event,
    staleTime: 0,
  });
}

export function useSendOrderEmail(rentoutId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { event: EmailEvent; to: string; subject: string; body: string }) => api.post<EmailLogDTO>(`/rentouts/${rentoutId}/email`, p),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["email-log"] }),
  });
}

// --- WhatsApp (click-to-send) ---

const WA_TEMPLATES = ["settings", "whatsapp-templates"];

export function useWhatsappTemplates() {
  return useQuery({ queryKey: WA_TEMPLATES, queryFn: () => api.get<EmailTemplateDTO[]>("/settings/whatsapp-templates") });
}

export function useSaveWhatsappTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ event, body }: { event: EmailEvent; body: string }) => api.put<EmailTemplateDTO>(`/settings/whatsapp-templates/${event}`, { body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: WA_TEMPLATES }),
  });
}

export function useResetWhatsappTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (event: EmailEvent) => api.delete<EmailTemplateDTO>(`/settings/whatsapp-templates/${event}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: WA_TEMPLATES }),
  });
}

export function useWhatsappPreview(rentoutId: string, event: EmailEvent) {
  return useQuery({
    queryKey: ["whatsapp-preview", rentoutId, event],
    queryFn: () => api.get<{ phone: string; phones: string[]; text: string }>(`/rentouts/${rentoutId}/whatsapp-preview?event=${event}`),
    staleTime: 0,
  });
}

export function useLogWhatsapp(rentoutId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { event: EmailEvent; phone: string; text: string }) => api.post<EmailLogDTO>(`/rentouts/${rentoutId}/whatsapp`, p),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["email-log"] }),
  });
}
