import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { AssistantMemory } from "@arcula/shared-types";

export const assistantMemoriesKey = ["assistant-memories"] as const;

export type AssistantMemoryKind = AssistantMemory["kind"];

/** Everything the assistant remembers about the user across conversations. */
export function useAssistantMemories() {
  return useQuery({
    queryKey: assistantMemoriesKey,
    queryFn: () => apiClient.get<AssistantMemory[]>("/chat/memories"),
  });
}

export function useCreateAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { kind: AssistantMemoryKind; content: string }) =>
      apiClient.post<AssistantMemory>("/chat/memories", data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assistantMemoriesKey });
    },
  });
}

export function useUpdateAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; kind?: AssistantMemoryKind; content?: string }) =>
      apiClient.patch<AssistantMemory>(`/chat/memories/${id}`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assistantMemoriesKey });
    },
  });
}

export function useDeleteAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/chat/memories/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assistantMemoriesKey });
    },
  });
}
