"use client";

import { useEffect, useMemo, useRef, useState, Fragment, type ReactNode } from "react";
import {
  Search,
  Pencil,
  Trash2,
  EyeOff,
  RotateCcw,
  ArrowUpDown,
  SlidersHorizontal,
  Plus,
  Download,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import ServiceForm from "./forms/ServiceForm";
import type { Category, StaffMember } from "@/lib/api";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/backoffice/ui/dialog";
import { Button } from "@/components/backoffice/ui/button";

export interface Column {
  key: string;
  label: string;
}

interface BackofficeTableProps {
  title: string;
  columns: Column[];
  data: Record<string, any>[];
  searchPlaceholder?: string;
  type?: "utilizadores" | "produtos" | "serviços" | "vendas" | "marcações" | "outros";
  onSave?: (data: any, editingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onReactivate?: (id: string) => Promise<void>;
  onRemove?: (id: string) => Promise<void>;
  categories?: Category[];
  staff?: StaffMember[];
  toolbarActions?: ReactNode;
  renderActions?: (row: Record<string, any>) => ReactNode;
  showFilters?: boolean;
  beforeTable?: ReactNode;
  renderRowPanel?: (row: Record<string, any>) => ReactNode;
  onRowClick?: (row: Record<string, any>) => void;
  expandedRowId?: string | number;

}

type BackofficeType = NonNullable<BackofficeTableProps["type"]>;

interface FilterState {
  role: string;
  createdFrom: string;
  createdTo: string;
  category: string;
  priceMin: string;
  priceMax: string;
  stockMin: string;
  stockMax: string;
  durationMin: string;
  durationMax: string;
  status: string;
  dateFrom: string;
  dateTo: string;
  timeFrom: string;
  timeTo: string;
  serviceName: string;
  workerName: string;
}

interface SortOption {
  value: string;
  label: string;
}

const DEFAULT_FILTERS: FilterState = {
  role: "",
  createdFrom: "",
  createdTo: "",
  category: "",
  priceMin: "",
  priceMax: "",
  stockMin: "",
  stockMax: "",
  durationMin: "",
  durationMax: "",
  status: "",
  dateFrom: "",
  dateTo: "",
  timeFrom: "",
  timeTo: "",
  serviceName: "",
  workerName: "",
};

const SORT_OPTIONS: Record<BackofficeType, SortOption[]> = {
  utilizadores: [
    { value: "alphabetical", label: "Alfabeticamente" },
    { value: "newest", label: "Mais Recente" },
    { value: "oldest", label: "Mais Antigo" },
  ],
  produtos: [
    { value: "alphabetical", label: "Alfabeticamente" },
    { value: "price", label: "Preço" },
    { value: "stock", label: "Stock" },
    { value: "newest", label: "Mais Recente" },
    { value: "oldest", label: "Mais Antigo" },
  ],
  serviços: [
    { value: "alphabetical", label: "Alfabeticamente" },
    { value: "newest", label: "Mais Recente" },
    { value: "oldest", label: "Mais Antigo" },
    { value: "duration", label: "Duração" },
  ],
  vendas: [
    { value: "price", label: "Preço" },
    { value: "newest", label: "Mais Recente" },
    { value: "oldest", label: "Mais Antigo" },
  ],
  marcações: [
    { value: "appointmentNewest", label: "Data de Marcação (Mais recente)" },
    { value: "appointmentOldest", label: "Data de Marcação (Mais antiga)" },
  ],
  outros: [],
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrador",
  WORKER: "Profissional",
  CLIENT: "Cliente",
};

const CATEGORY_LABELS: Record<string, string> = {
  MAQUILHAGEM: "Maquilhagem",
  PINCEIS: "Pincéis",
  ACESSORIOS: "Acessórios",
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendente",
  PAID: "Pago",
  SHIPPED: "Enviado",
  DELIVERED: "Entregue",
  CANCELLED: "Cancelado",
};

function normalizeLabel(value: string) {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseNumberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    let sanitized = value.trim().replace(/[^\d,.-]/g, "");
    if (!sanitized) {
      return null;
    }

    if (sanitized.includes(",") && sanitized.includes(".")) {
      sanitized = sanitized.replace(/\./g, "").replace(",", ".");
    } else {
      sanitized = sanitized.replace(",", ".");
    }

    const parsed = Number.parseFloat(sanitized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  if (typeof value === "number") {
    const numericDate = new Date(value);
    return Number.isNaN(numericDate.getTime()) ? null : numericDate;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const ptDateMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ptDateMatch) {
    const [, day, month, year] = ptDateMatch;
    const ptDate = new Date(`${year}-${month}-${day}T00:00:00`);
    return Number.isNaN(ptDate.getTime()) ? null : ptDate;
  }

  const isoDateMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateMatch) {
    const isoDate = new Date(`${trimmed}T00:00:00`);
    return Number.isNaN(isoDate.getTime()) ? null : isoDate;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toTimestamp(value: unknown): number | null {
  const parsedDate = parseDateValue(value);
  return parsedDate ? parsedDate.getTime() : null;
}

function parseDateInputBoundary(value: string, endOfDay: boolean): number | null {
  if (!value) {
    return null;
  }

  const boundaryDate = parseDateValue(value);
  if (!boundaryDate) {
    return null;
  }

  if (endOfDay) {
    boundaryDate.setHours(23, 59, 59, 999);
  } else {
    boundaryDate.setHours(0, 0, 0, 0);
  }

  return boundaryDate.getTime();
}

function parseTimeToMinutes(value: unknown): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) {
    return null;
  }

  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

function inNumberRange(value: number | null, minRaw: string, maxRaw: string) {
  const min = parseNumberValue(minRaw);
  const max = parseNumberValue(maxRaw);

  if (min === null && max === null) {
    return true;
  }

  if (value === null) {
    return false;
  }

  if (min !== null && value < min) {
    return false;
  }

  if (max !== null && value > max) {
    return false;
  }

  return true;
}

function inDateRange(value: number | null, from: string, to: string) {
  const min = parseDateInputBoundary(from, false);
  const max = parseDateInputBoundary(to, true);

  if (min === null && max === null) {
    return true;
  }

  if (value === null) {
    return false;
  }

  if (min !== null && value < min) {
    return false;
  }

  if (max !== null && value > max) {
    return false;
  }

  return true;
}

function inTimeRange(value: number | null, from: string, to: string) {
  const min = parseTimeToMinutes(from);
  const max = parseTimeToMinutes(to);

  if (min === null && max === null) {
    return true;
  }

  if (value === null) {
    return false;
  }

  if (min !== null && value < min) {
    return false;
  }

  if (max !== null && value > max) {
    return false;
  }

  return true;
}

function uniqueStringValues(rows: Record<string, any>[], key: string) {
  const values = new Set<string>();

  rows.forEach((row) => {
    const raw = row[key];
    if (raw === null || raw === undefined) {
      return;
    }

    const normalized = String(raw).trim();
    if (normalized) {
      values.add(normalized);
    }
  });

  return Array.from(values).sort((a, b) =>
    a.localeCompare(b, "pt-PT", { sensitivity: "base" }),
  );
}

function mergeOptionValues(base: string[], extra: string[]) {
  return Array.from(new Set([...base, ...extra]));
}

function getAppointmentTimestamp(row: Record<string, any>) {
  const dateTimeTimestamp = toTimestamp(row.dateTime);
  if (dateTimeTimestamp !== null) {
    return dateTimeTimestamp;
  }

  const dateTimestamp = toTimestamp(row.date);
  if (dateTimestamp === null) {
    return null;
  }

  const minutes = parseTimeToMinutes(row.time) ?? 0;
  return dateTimestamp + minutes * 60 * 1000;
}

function compareNullableNumbers(
  first: number | null,
  second: number | null,
  order: "asc" | "desc",
) {
  if (first === null && second === null) {
    return 0;
  }

  if (first === null) {
    return 1;
  }

  if (second === null) {
    return -1;
  }

  return order === "asc" ? first - second : second - first;
}

function toCsvCell(value: unknown) {
  const normalized = value === null || value === undefined ? "" : String(value);
  const escaped = normalized.replace(/"/g, '""');
  return `"${escaped}"`;
}

function downloadCsvFile(filename: string, csvContent: string) {
  const csvWithBom = `\uFEFF${csvContent}`;
  const blob = new Blob([csvWithBom], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function BackofficeTable({
  title,
  columns,
  data,
  searchPlaceholder = "Pesquisar...",
  type = "outros",
  onSave,
  onDelete,
  onReactivate,
  onRemove,
  categories = [],
  staff = [],
  toolbarActions,
  renderActions,
  showFilters = true,
  beforeTable, renderRowPanel, onRowClick, expandedRowId,
}: BackofficeTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState("");
  const [filters, setFilters] = useState<FilterState>({ ...DEFAULT_FILTERS });
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editRowData, setEditRowData] = useState<Record<string, any> | null>(
    null,
  );
  const [isEditing, setIsEditing] = useState(false);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [deleteRowData, setDeleteRowData] = useState<Record<string, any> | null>(null);

  const [currentFormData, setCurrentFormData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const formRef = useRef<any>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  const sortOptions = useMemo(() => SORT_OPTIONS[type], [type]);

  const roleOptions = useMemo(
    () => mergeOptionValues(["ADMIN", "WORKER", "CLIENT"], uniqueStringValues(data, "role")),
    [data],
  );
  const categoryOptions = useMemo(
    () =>
      mergeOptionValues(
        ["MAQUILHAGEM", "PINCEIS", "ACESSORIOS"],
        uniqueStringValues(data, "category"),
      ),
    [data],
  );
  const statusOptions = useMemo(
    () =>
      mergeOptionValues(
        ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"],
        uniqueStringValues(data, "status"),
      ),
    [data],
  );
  const serviceOptions = useMemo(() => uniqueStringValues(data, "serviceName"), [data]);
  const workerOptions = useMemo(() => uniqueStringValues(data, "workerName"), [data]);

  useEffect(() => {
    setSortOption("");
    setFilters({ ...DEFAULT_FILTERS });
    setIsSortOpen(false);
    setIsFilterOpen(false);
  }, [type]);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      const targetNode = event.target as Node;

      if (isSortOpen && sortMenuRef.current && !sortMenuRef.current.contains(targetNode)) {
        setIsSortOpen(false);
      }

      if (isFilterOpen && filterMenuRef.current && !filterMenuRef.current.contains(targetNode)) {
        setIsFilterOpen(false);
      }
    };

    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [isSortOpen, isFilterOpen]);

  const updateFilter = (key: keyof FilterState, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const clearFilters = () => {
    setFilters({ ...DEFAULT_FILTERS });
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      let finalData = currentFormData;

      // If the form has a direct submit method (for deferred uploads)
      if (formRef.current?.submit) {
        finalData = await formRef.current.submit();
      }

      if (!finalData || !onSave) {
        setIsLoading(false);
        return;
      }
      
      const editingId = isEditOpen && editRowData ? editRowData.id : undefined;
      await onSave(finalData, editingId);
      setIsAddOpen(false);
      setIsEditOpen(false);
      setIsEditing(false);
      setCurrentFormData(null);
      toast.success(editingId ? "Registo atualizado com sucesso." : "Registo criado com sucesso.");
    } catch (error) {
      console.error("Error saving:", error);
      const message = error instanceof Error ? error.message : "Ocorreu um erro ao guardar.";
      toast.error("Erro ao guardar", {
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const handleReactivate = async (id: string) => {
    if (!onReactivate) return;
    setReactivatingId(id);
    try {
      await onReactivate(id);
      toast.success("Serviço reativado com sucesso.");
    } catch (error) {
      toast.error("Erro ao reativar", { description: error instanceof Error ? error.message : "Tente novamente." });
    } finally {
      setReactivatingId(null);
    }
  };

  const handleDelete = async () => {
    const action = removing ? onRemove : onDelete;
    if (!deleteRowData || !action) return;
    
    setIsLoading(true);
    try {
      await action(deleteRowData.id);
      setIsDeleteOpen(false);
      setDeleteRowData(null);
      toast.success(removing ? "Serviço eliminado." : "Serviço desativado com sucesso.");
    } catch (error) {
      console.error("Error deleting:", error);
      const message = error instanceof Error ? error.message : "Tente novamente.";
      toast.error(removing ? "Erro ao eliminar" : "Erro ao desativar", {
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const activeFilterCount = useMemo(() => {
    switch (type) {
      case "utilizadores":
        return [filters.role, filters.createdFrom, filters.createdTo].filter(Boolean).length;
      case "produtos":
        return [
          filters.category,
          filters.priceMin,
          filters.priceMax,
          filters.stockMin,
          filters.stockMax,
          filters.createdFrom,
          filters.createdTo,
        ].filter(Boolean).length;
      case "serviços":
        return [filters.durationMin, filters.durationMax].filter(Boolean).length;
      case "vendas":
        return [
          filters.status,
          filters.priceMin,
          filters.priceMax,
          filters.dateFrom,
          filters.dateTo,
        ].filter(Boolean).length;
      case "marcações":
        return [
          filters.timeFrom,
          filters.timeTo,
          filters.dateFrom,
          filters.dateTo,
          filters.serviceName,
          filters.workerName,
        ].filter(Boolean).length;
      default:
        return 0;
    }
  }, [filters, type]);

  const searchedData = useMemo(
    () =>
      data.filter((row) =>
        columns.some((col) =>
          String(row[col.key] ?? "")
            .toLowerCase()
            .includes(searchQuery.toLowerCase()),
        ),
      ),
    [data, columns, searchQuery],
  );

  const tableData = useMemo(() => {
    const filteredRows = searchedData.filter((row) => {
      switch (type) {
        case "utilizadores": {
          const roleMatches = !filters.role || String(row.role ?? "") === filters.role;
          const createdAtMatches = inDateRange(
            toTimestamp(row.createdAt),
            filters.createdFrom,
            filters.createdTo,
          );

          return roleMatches && createdAtMatches;
        }
        case "produtos": {
          const categoryMatches =
            !filters.category || String(row.category ?? "") === filters.category;
          const priceMatches = inNumberRange(
            parseNumberValue(row.price ?? row.basePrice),
            filters.priceMin,
            filters.priceMax,
          );
          const stockMatches = inNumberRange(
            parseNumberValue(row.totalStock ?? row.stock),
            filters.stockMin,
            filters.stockMax,
          );
          const createdAtMatches = inDateRange(
            toTimestamp(row.createdAt),
            filters.createdFrom,
            filters.createdTo,
          );

          return categoryMatches && priceMatches && stockMatches && createdAtMatches;
        }
        case "serviços": {
          return inNumberRange(
            parseNumberValue(row.duration),
            filters.durationMin,
            filters.durationMax,
          );
        }
        case "vendas": {
          const statusMatches = !filters.status || String(row.status ?? "") === filters.status;
          const priceMatches = inNumberRange(
            parseNumberValue(row.amount),
            filters.priceMin,
            filters.priceMax,
          );
          const dateMatches = inDateRange(
            toTimestamp(row.date),
            filters.dateFrom,
            filters.dateTo,
          );

          return statusMatches && priceMatches && dateMatches;
        }
        case "marcações": {
          const timeMatches = inTimeRange(
            parseTimeToMinutes(row.time),
            filters.timeFrom,
            filters.timeTo,
          );
          const dateMatches = inDateRange(
            getAppointmentTimestamp(row),
            filters.dateFrom,
            filters.dateTo,
          );
          const serviceMatches =
            !filters.serviceName || String(row.serviceName ?? "") === filters.serviceName;
          const workerMatches =
            !filters.workerName || String(row.workerName ?? "") === filters.workerName;

          return timeMatches && dateMatches && serviceMatches && workerMatches;
        }
        default:
          return true;
      }
    });

    if (!sortOption) {
      return filteredRows;
    }

    const sortedRows = [...filteredRows];
    sortedRows.sort((firstRow, secondRow) => {
      switch (sortOption) {
        case "alphabetical": {
          const firstValue = String(firstRow.name ?? "");
          const secondValue = String(secondRow.name ?? "");
          return firstValue.localeCompare(secondValue, "pt-PT", { sensitivity: "base" });
        }
        case "newest": {
          const firstTimestamp =
            type === "vendas"
              ? toTimestamp(firstRow.date)
              : toTimestamp(firstRow.createdAt);
          const secondTimestamp =
            type === "vendas"
              ? toTimestamp(secondRow.date)
              : toTimestamp(secondRow.createdAt);

          return compareNullableNumbers(firstTimestamp, secondTimestamp, "desc");
        }
        case "oldest": {
          const firstTimestamp =
            type === "vendas"
              ? toTimestamp(firstRow.date)
              : toTimestamp(firstRow.createdAt);
          const secondTimestamp =
            type === "vendas"
              ? toTimestamp(secondRow.date)
              : toTimestamp(secondRow.createdAt);

          return compareNullableNumbers(firstTimestamp, secondTimestamp, "asc");
        }
        case "price": {
          const firstValue =
            type === "vendas"
              ? parseNumberValue(firstRow.amount)
              : parseNumberValue(firstRow.price ?? firstRow.basePrice);
          const secondValue =
            type === "vendas"
              ? parseNumberValue(secondRow.amount)
              : parseNumberValue(secondRow.price ?? secondRow.basePrice);
          return compareNullableNumbers(firstValue, secondValue, "asc");
        }
        case "stock": {
          const firstValue = parseNumberValue(firstRow.totalStock ?? firstRow.stock);
          const secondValue = parseNumberValue(secondRow.totalStock ?? secondRow.stock);
          return compareNullableNumbers(firstValue, secondValue, "asc");
        }
        case "duration": {
          const firstValue = parseNumberValue(firstRow.duration);
          const secondValue = parseNumberValue(secondRow.duration);
          return compareNullableNumbers(firstValue, secondValue, "asc");
        }
        case "appointmentNewest": {
          const firstValue = getAppointmentTimestamp(firstRow);
          const secondValue = getAppointmentTimestamp(secondRow);
          return compareNullableNumbers(firstValue, secondValue, "desc");
        }
        case "appointmentOldest": {
          const firstValue = getAppointmentTimestamp(firstRow);
          const secondValue = getAppointmentTimestamp(secondRow);
          return compareNullableNumbers(firstValue, secondValue, "asc");
        }
        default:
          return 0;
      }
    });

    return sortedRows;
  }, [searchedData, filters, sortOption, type]);

  const handleExportCsv = () => {
    if (tableData.length === 0) {
      toast.error("Sem dados para exportar.");
      return;
    }

    const exportColumns = columns;
    const headerRow = exportColumns.map((column) => toCsvCell(column.label)).join(";");
    const rows = tableData.map((row) =>
      exportColumns.map((column) => toCsvCell(row[column.key])).join(";"),
    );

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    const safeTitle = title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "-")
      .toLowerCase();
    const fileName = `${safeTitle}-${year}-${month}-${day}.csv`;

    downloadCsvFile(fileName, [headerRow, ...rows].join("\n"));
    toast.success("Exportação concluída.", {
      description: `Ficheiro ${fileName} descarregado.`,
    });
  };

  return (
    <div className="backoffice-content">
      <h1 className="backoffice-content-title">{title}</h1>

      <div className="backoffice-topbar">
        <div className="backoffice-search">
          <Search size={16} className="backoffice-search-icon" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="backoffice-topbar-actions">
          {toolbarActions}
          {(type === "utilizadores" ||
            type === "produtos" ||
            type === "serviços") && (
            <button
              className="backoffice-btn"
              onClick={() => setIsAddOpen(true)}
            >
              <Plus size={14} />
              Adicionar
            </button>
          )}
          {(type === "vendas" || type === "marcações") && (
            <button className="backoffice-btn" onClick={handleExportCsv}>
              <Download size={14} />
              Exportar
            </button>
          )}
          {sortOptions.length > 0 && (
            <div className="backoffice-menu-wrap" ref={sortMenuRef}>
              <button
                className={`backoffice-btn ${sortOption ? "active" : ""}`}
                onClick={() => {
                  setIsSortOpen((prev) => !prev);
                  setIsFilterOpen(false);
                }}
              >
                <ArrowUpDown size={14} />
                Ordenar
              </button>
              {isSortOpen && (
                <div className="backoffice-menu-panel">
                  <div className="backoffice-menu-title">Ordenar por</div>
                  <div className="backoffice-option-list">
                    <label className="backoffice-option-item">
                      <input
                        type="radio"
                        name={`sort-${type}`}
                        checked={sortOption === ""}
                        onChange={() => {
                          setSortOption("");
                          setIsSortOpen(false);
                        }}
                      />
                      Padrão
                    </label>
                    {sortOptions.map((option) => (
                      <label key={option.value} className="backoffice-option-item">
                        <input
                          type="radio"
                          name={`sort-${type}`}
                          checked={sortOption === option.value}
                          onChange={() => {
                            setSortOption(option.value);
                            setIsSortOpen(false);
                          }}
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {showFilters && <div className="backoffice-menu-wrap" ref={filterMenuRef}>
            <button
              className={`backoffice-btn ${activeFilterCount > 0 ? "active" : ""}`}
              onClick={() => {
                setIsFilterOpen((prev) => !prev);
                setIsSortOpen(false);
              }}
            >
              <SlidersHorizontal size={14} />
              {activeFilterCount > 0 ? `Filtrar (${activeFilterCount})` : "Filtrar"}
            </button>
            {isFilterOpen && (
              <div className="backoffice-menu-panel backoffice-filter-panel">
                <div className="backoffice-menu-title">Filtros</div>

                {type === "utilizadores" && (
                  <>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Função</label>
                      <select
                        className="backoffice-filter-input"
                        value={filters.role}
                        onChange={(e) => updateFilter("role", e.target.value)}
                      >
                        <option value="">Todas</option>
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role] ?? normalizeLabel(role)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Data de Criação</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.createdFrom}
                          onChange={(e) => updateFilter("createdFrom", e.target.value)}
                        />
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.createdTo}
                          onChange={(e) => updateFilter("createdTo", e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                {type === "produtos" && (
                  <>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Categoria</label>
                      <select
                        className="backoffice-filter-input"
                        value={filters.category}
                        onChange={(e) => updateFilter("category", e.target.value)}
                      >
                        <option value="">Todas</option>
                        {categoryOptions.map((category) => (
                          <option key={category} value={category}>
                            {CATEGORY_LABELS[category] ?? normalizeLabel(category)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Preço</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Mín"
                          className="backoffice-filter-input"
                          value={filters.priceMin}
                          onChange={(e) => updateFilter("priceMin", e.target.value)}
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Máx"
                          className="backoffice-filter-input"
                          value={filters.priceMax}
                          onChange={(e) => updateFilter("priceMax", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Stock</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="number"
                          min="0"
                          placeholder="Mín"
                          className="backoffice-filter-input"
                          value={filters.stockMin}
                          onChange={(e) => updateFilter("stockMin", e.target.value)}
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="Máx"
                          className="backoffice-filter-input"
                          value={filters.stockMax}
                          onChange={(e) => updateFilter("stockMax", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Data de Criação</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.createdFrom}
                          onChange={(e) => updateFilter("createdFrom", e.target.value)}
                        />
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.createdTo}
                          onChange={(e) => updateFilter("createdTo", e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                {type === "serviços" && (
                  <div className="backoffice-filter-group">
                    <label className="backoffice-filter-label">Duração (min)</label>
                    <div className="backoffice-filter-range">
                      <input
                        type="number"
                        min="0"
                        placeholder="Mín"
                        className="backoffice-filter-input"
                        value={filters.durationMin}
                        onChange={(e) => updateFilter("durationMin", e.target.value)}
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Máx"
                        className="backoffice-filter-input"
                        value={filters.durationMax}
                        onChange={(e) => updateFilter("durationMax", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {type === "vendas" && (
                  <>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Estado</label>
                      <select
                        className="backoffice-filter-input"
                        value={filters.status}
                        onChange={(e) => updateFilter("status", e.target.value)}
                      >
                        <option value="">Todos</option>
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {ORDER_STATUS_LABELS[status] ?? normalizeLabel(status)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Preço</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Mín"
                          className="backoffice-filter-input"
                          value={filters.priceMin}
                          onChange={(e) => updateFilter("priceMin", e.target.value)}
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Máx"
                          className="backoffice-filter-input"
                          value={filters.priceMax}
                          onChange={(e) => updateFilter("priceMax", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Data</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.dateFrom}
                          onChange={(e) => updateFilter("dateFrom", e.target.value)}
                        />
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.dateTo}
                          onChange={(e) => updateFilter("dateTo", e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                {type === "marcações" && (
                  <>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Hora</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="time"
                          className="backoffice-filter-input"
                          value={filters.timeFrom}
                          onChange={(e) => updateFilter("timeFrom", e.target.value)}
                        />
                        <input
                          type="time"
                          className="backoffice-filter-input"
                          value={filters.timeTo}
                          onChange={(e) => updateFilter("timeTo", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Data</label>
                      <div className="backoffice-filter-range">
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.dateFrom}
                          onChange={(e) => updateFilter("dateFrom", e.target.value)}
                        />
                        <input
                          type="date"
                          className="backoffice-filter-input"
                          value={filters.dateTo}
                          onChange={(e) => updateFilter("dateTo", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Serviço</label>
                      <select
                        className="backoffice-filter-input"
                        value={filters.serviceName}
                        onChange={(e) => updateFilter("serviceName", e.target.value)}
                      >
                        <option value="">Todos</option>
                        {serviceOptions.map((serviceName) => (
                          <option key={serviceName} value={serviceName}>
                            {serviceName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="backoffice-filter-group">
                      <label className="backoffice-filter-label">Profissional</label>
                      <select
                        className="backoffice-filter-input"
                        value={filters.workerName}
                        onChange={(e) => updateFilter("workerName", e.target.value)}
                      >
                        <option value="">Todos</option>
                        {workerOptions.map((workerName) => (
                          <option key={workerName} value={workerName}>
                            {workerName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div className="backoffice-filter-footer">
                  <button className="backoffice-filter-clear" onClick={clearFilters}>
                    Limpar filtros
                  </button>
                  <button
                    className="backoffice-filter-close"
                    onClick={() => setIsFilterOpen(false)}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>}
        </div>
      </div>

      {beforeTable}
      <div className="backoffice-table-wrapper">
        <table className="backoffice-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
              <th className="actions-col">Ações</th>
            </tr>
          </thead>
          <tbody>
            {tableData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="backoffice-empty">
                  Nenhum resultado encontrado.
                </td>
              </tr>
            ) : (
              tableData.map((row, idx) => {
                const panel = renderRowPanel?.(row);
                return (
                <Fragment key={row.id ?? idx}>
                <tr data-expanded={onRowClick ? row.id === expandedRowId : undefined} className={onRowClick ? "backoffice-expandable-row" : undefined}
                  onClick={onRowClick ? event => {
                    if (!(event.target as HTMLElement).closest('button, a, input, select, textarea, label')) onRowClick(row);
                  } : undefined}>

                  {columns.map((col) => (
                    <td key={col.key}>{renderCell(row[col.key])}</td>
                  ))}
                  <td className="actions-col">
                    <div className="backoffice-actions">
                      {renderActions ? renderActions(row) : <>
                      <button
                        className="backoffice-action-btn"
                        title="Editar / Ver mais"
                        onClick={() => {
                          setEditRowData(row);
                          setIsEditing(false); // Reset to read-only view
                          setIsEditOpen(true);
                        }}
                      >
                        {type === "serviços" ? <Pencil size={15} /> : <Search size={15} />}
                      </button>
                      {onReactivate && row.active === false ? <button
                        className="backoffice-action-btn"
                        title="Reativar serviço"
                        aria-label="Reativar serviço"
                        disabled={reactivatingId === row.id}
                        onClick={() => void handleReactivate(row.id)}
                      >
                        {reactivatingId === row.id ? <Loader2 className="animate-spin" size={15} /> : <RotateCcw size={15} />}
                      </button> : <button
                        className="backoffice-action-btn"
                        title="Desativar serviço"
                        aria-label="Desativar serviço"
                        onClick={() => {
                          setRemoving(false);
                          setDeleteRowData(row);
                          setIsDeleteOpen(true);
                        }}
                      >
                        <EyeOff size={15} />
                      </button>}
                      {onRemove && <button
                        className="backoffice-action-btn delete"
                        title="Eliminar serviço"
                        aria-label="Eliminar serviço"
                        onClick={() => {
                          setRemoving(true);
                          setDeleteRowData(row);
                          setIsDeleteOpen(true);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>}
                      </>}
                    </div>
                  </td>
                </tr>
                {panel && <tr className="backoffice-row-panel"><td colSpan={columns.length + 1}>{panel}</td></tr>}
                </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className={`${type === "produtos" ? "sm:max-w-2xl" : "sm:max-w-lg"} ${type === "serviços" ? "service-editor-dialog bg-white" : "max-h-[90vh] overflow-y-auto"}`}>
          <DialogHeader className={type === "serviços" ? "service-editor-header" : undefined}>
            <DialogTitle>{type === "serviços" ? "Novo serviço" : `Adicionar novo registo em ${title}`}</DialogTitle>
            <DialogDescription className={type === "serviços" ? "sr-only" : undefined}>
              Preencha os campos abaixo para criar um novo registo nesta tabela.
            </DialogDescription>
          </DialogHeader>

          <div className={type === "serviços" ? "service-editor-body" : "py-4"}>
            
            {type === "serviços" && <ServiceForm ref={formRef} categories={categories} staff={staff} onChange={setCurrentFormData} />}
            
            
            
            {type === "outros" && (
              <div className="text-sm text-neutral-500 italic">
                O formulário para esta categoria ainda não está disponível.
              </div>
            )}
          </div>

          <DialogFooter className={type === "serviços" ? "service-editor-footer" : "sticky bottom-0 bg-white pt-2 border-t border-neutral-100"}>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancelar
            </Button>
            <Button 
                className="bg-[#93714B] hover:bg-[#795A37] text-white" 
                onClick={handleSave}
                disabled={isLoading}
            >
              {isLoading ? <Loader2 className="animate-spin" size={16} /> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className={`${type === "produtos" ? "sm:max-w-2xl" : "sm:max-w-lg"} ${type === "serviços" ? "service-editor-dialog bg-white" : "max-h-[90vh] overflow-y-auto"}`}>
          <DialogHeader className={type === "serviços" ? "service-editor-header" : undefined}>
            <DialogTitle>Ver/Editar Registo</DialogTitle>
            <DialogDescription>
              A ver/editar as informações selecionadas em {title}.
            </DialogDescription>
          </DialogHeader>
            <div className={type === "serviços" ? "service-editor-body" : "py-4"}>
              {editRowData && (
                <>
                  
                  {type === "serviços" && <ServiceForm key={String(editRowData.id)} ref={formRef} initialData={editRowData} categories={categories} staff={staff} isReadOnly={!isEditing} onChange={setCurrentFormData} />}
                  
                  
                  
                  {type === "outros" && (
                  <div className="py-2 text-sm text-[#333] flex flex-col gap-2">
                    {columns.map((col) => (
                      <div key={col.key}>
                        <span className="font-semibold text-[#93714B]">
                          {col.label}:{" "}
                        </span>
                        {String(editRowData[col.key] ?? "-")}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <DialogFooter className={type === "serviços" ? "service-editor-footer" : "bg-white pt-4 border-t border-neutral-100 flex items-center justify-end gap-2 sticky bottom-0"}>
            {!isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditOpen(false)}>
                  Fechar
                </Button>
                <Button 
                  className="bg-[#93714B] hover:bg-[#795A37] text-white"
                  onClick={() => setIsEditing(true)}
                >
                  Editar
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Cancelar
                </Button>
                <Button 
                    className="bg-[#93714B] hover:bg-[#795A37] text-white"
                    onClick={handleSave}
                    disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="animate-spin" size={16} /> : "Guardar"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className={type === "serviços" ? "bg-white" : ""}>
          <DialogHeader>
            <DialogTitle>{removing ? `Eliminar "${deleteRowData?.name ?? "serviço"}"?` : "Desativar serviço"}</DialogTitle>
            <DialogDescription>
              {removing
                ? "O serviço desaparece do site e desta lista e não pode ser recuperado. As marcações já feitas mantêm-se na agenda."
                : "O serviço deixa de aparecer no site e de aceitar marcações. O histórico de marcações mantém-se e pode reativá-lo a qualquer momento."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="animate-spin" size={16} /> : removing ? "Eliminar" : "Desativar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function renderCell(value: any) {
  if (typeof value === "boolean") {
    return (
      <span className={`backoffice-badge ${value ? "active" : "inactive"}`}>
        {value ? "Ativo" : "Inativo"}
      </span>
    );
  }

  if (typeof value === "string") {
    const statusMap: Record<string, string> = {
      PENDING: "pending",
      CONFIRMED: "confirmed",
      CANCELLED: "cancelled",
      COMPLETED: "completed",
      PAID: "paid",
      SHIPPED: "shipped",
      DELIVERED: "delivered",
    };
    if (statusMap[value]) {
      const labels: Record<string, string> = {
        PENDING: "Pendente",
        CONFIRMED: "Confirmado",
        CANCELLED: "Cancelado",
        COMPLETED: "Concluído",
        PAID: "Pago",
        SHIPPED: "Enviado",
        DELIVERED: "Entregue",
      };
      return (
        <span className={`backoffice-badge ${statusMap[value]}`}>
          {labels[value]}
        </span>
      );
    }
  }

  return value;
}
