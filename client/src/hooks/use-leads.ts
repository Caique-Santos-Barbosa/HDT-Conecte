import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreateLeadRequest, type BulkActionRequest } from "@shared/routes";
import { InsertLead } from "@shared/schema";

export function useLeads(filters?: { search?: string; tag?: string; status?: string }) {
  return useQuery({
    queryKey: [api.leads.list.path, filters],
    queryFn: async () => {
      const url = buildUrl(api.leads.list.path);
      const params = new URLSearchParams();
      if (filters?.search) params.append("search", filters.search);
      if (filters?.tag) params.append("tag", filters.tag);
      if (filters?.status) params.append("status", filters.status);
      
      const res = await fetch(`${url}?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leads");
      return api.leads.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateLeadRequest) => {
      const res = await fetch(api.leads.create.path, {
        method: api.leads.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create lead");
      return api.leads.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.leads.list.path] }),
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: number } & Partial<InsertLead>) => {
      const url = buildUrl(api.leads.update.path, { id });
      const res = await fetch(url, {
        method: api.leads.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update lead");
      return api.leads.update.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.leads.list.path] }),
  });
}

export function useDeleteLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.leads.delete.path, { id });
      const res = await fetch(url, {
        method: api.leads.delete.method,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete lead");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.leads.list.path] }),
  });
}

export function useBulkLeads() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: BulkActionRequest) => {
      const res = await fetch(api.leads.bulk.path, {
        method: api.leads.bulk.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to perform bulk action");
      return api.leads.bulk.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.leads.list.path] }),
  });
}

export function useImportLeads() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch(api.leads.import.path, {
        method: api.leads.import.method,
        body: formData,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to import leads");
      return api.leads.import.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.leads.list.path] }),
  });
}

export function useAllTags() {
  return useQuery({
    queryKey: [api.leads.tags.path],
    queryFn: async () => {
      const res = await fetch(api.leads.tags.path, { credentials: "include" });
      if (!res.ok) throw new Error("Falha ao buscar tags");
      return api.leads.tags.responses[200].parse(await res.json());
    },
  });
}
