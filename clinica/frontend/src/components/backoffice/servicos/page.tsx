"use client";

import { useState, useEffect, useCallback } from "react";
import BackofficeTable, {
  Column,
} from "@/components/backoffice/BackofficeTable";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const columns: Column[] = [
  { key: "name", label: "Nome" },
  { key: "duration", label: "Duração (min)" },
  { key: "priceDisplay", label: "Preço" },
  { key: "createdAt", label: "Criado em" },
];

export default function ServicosPage() {
  const [services, setServices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchServices = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/backoffice/services");

      if (!res.ok) {
        throw new Error("Erro ao carregar serviços");
      }

      const data = await res.json();

      const formatted = data.map((service: any) => ({
        ...service,
        duration: service.durationInMinutes,
        price: service.price,
        priceDisplay: new Intl.NumberFormat("pt-PT", {
          style: "currency",
          currency: "EUR",
        }).format(service.price ?? 0),
        createdAt: new Date(service.createdAt).toLocaleDateString("pt-PT"),
      }));

      setServices(formatted);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch services:", err);
      setError("Não foi possível carregar os serviços.");
      toast.error("Erro ao carregar serviços", {
        description: "Não foi possível carregar os serviços. Tente novamente.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const handleSave = async (formData: any, editingId?: string) => {
    if (editingId) {
      const res = await fetch(`/api/backoffice/services/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText);
      }
    } else {
      const res = await fetch("/api/backoffice/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText);
      }
    }

    await fetchServices();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/backoffice/services/${id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText);
    }

    await fetchServices();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-120px)] gap-3">
        <Loader2 className="animate-spin text-[#AF0447]" size={24} />
        <span className="text-sm text-neutral-500 font-medium">A carregar serviços...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-sm text-destructive font-medium">{error}</p>
        <button
          onClick={fetchServices}
          className="text-xs text-[#AF0447] font-semibold hover:underline"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <BackofficeTable
      title="Serviços"
      columns={columns}
      data={services}
      searchPlaceholder="Pesquisar serviços..."
      type="serviços"
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );
}
