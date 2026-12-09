"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { toast } from "sonner";
import type { TranscriptItem } from "@/types/transcript";

export type ViewMode = "table" | "cards";
export type SortBy = "newest" | "oldest" | "longest";
export type DateRange = "all" | "today" | "7d" | "30d";

export function useTranscripts() {
  const [items, setItems] = useState<TranscriptItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [engineFilter, setEngineFilter] = useState<string>("all");
  const [langFilter, setLangFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<DateRange>("all");
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    setNowMs(Date.now());
  }, [items, dateFilter]);

  // 300ms debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchTranscripts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
      });
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/transcripts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load transcripts");
      const data = (await res.json()) as {
        items: TranscriptItem[];
        total: number;
        totalPages: number;
      };
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch history");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch]);

  useEffect(() => {
    fetchTranscripts();
  }, [fetchTranscripts]);

  // Stop speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredItems = useMemo(() => {
    const list = items.filter((item) => {
      if (engineFilter !== "all" && item.engine !== engineFilter) return false;
      if (langFilter !== "all" && item.language !== langFilter) return false;
      if (dateFilter !== "all" && nowMs > 0) {
        const ageMs = nowMs - new Date(item.createdAt).getTime();
        const dayMs = 86_400_000;
        if (dateFilter === "today" && ageMs > dayMs) return false;
        if (dateFilter === "7d" && ageMs > 7 * dayMs) return false;
        if (dateFilter === "30d" && ageMs > 30 * dayMs) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === "longest") {
        return b.text.length - a.text.length;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, engineFilter, langFilter, dateFilter, sortBy, nowMs]);

  const stats = useMemo(() => {
    const totalWords = items.reduce((acc, item) => {
      const words = item.text.trim() ? item.text.trim().split(/\s+/).length : 0;
      return acc + words;
    }, 0);
    const totalDurationSec = items.reduce((acc, item) => acc + (item.durationSec || 0), 0);
    const engineCounts = items.reduce<Record<string, number>>((acc, item) => {
      acc[item.engine] = (acc[item.engine] || 0) + 1;
      return acc;
    }, {});
    const topEngine =
      Object.entries(engineCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

    return {
      totalCount: total,
      totalWords,
      totalDurationSec,
      topEngine:
        topEngine === "whisper"
          ? "Whisper AI"
          : topEngine === "browser"
            ? "Browser Speech"
            : topEngine,
    };
  }, [items, total]);

  const updateTranscript = useCallback(
    async (id: string, patch: { title: string; text: string; language?: string }) => {
      const previous = items;
      // Optimistic update
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, ...patch, updatedAt: new Date().toISOString() }
            : item
        )
      );
      try {
        const res = await fetch(`/api/transcripts/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Update failed");
        const updated = (await res.json()) as TranscriptItem;
        setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
        toast.success("Transcript updated");
        return updated;
      } catch {
        setItems(previous);
        toast.error("Failed to update transcript — changes reverted");
        return null;
      }
    },
    [items]
  );

  const deleteTranscripts = useCallback(
    async (ids: string[]) => {
      const previous = items;
      const previousTotal = total;
      const idSet = new Set(ids);

      // Optimistic delete
      setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
      setTotal((t) => Math.max(0, t - ids.length));
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));

      try {
        await Promise.all(
          ids.map(async (id) => {
            const res = await fetch(`/api/transcripts/${id}`, {
              method: "DELETE",
            });
            if (!res.ok) throw new Error("Delete failed");
          })
        );
        toast.success(
          ids.length === 1
            ? "Transcript deleted"
            : `${ids.length} transcripts deleted`
        );
      } catch {
        setItems(previous);
        setTotal(previousTotal);
        toast.error("Failed to delete — restored");
      }
    },
    [items, total]
  );

  const toggleSpeak = useCallback(
    (item: TranscriptItem) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        toast.error("Text-to-Speech is not supported in this browser");
        return;
      }
      window.speechSynthesis.cancel();
      if (speakingId === item.id) {
        setSpeakingId(null);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = item.language === "en-IN" ? "en-IN" : "hi-IN";
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(item.id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingId]
  );

  const exportItems = useCallback((targetItems: TranscriptItem[], format: "csv" | "txt") => {
    if (targetItems.length === 0) return;

    let content = "";
    let mime = "text/plain;charset=utf-8";
    if (format === "csv") {
      mime = "text/csv;charset=utf-8";
      const header = ["ID", "Title", "Language", "Engine", "DurationSec", "CreatedAt", "Text"];
      const rows = targetItems.map((it) =>
        [
          it.id,
          `"${it.title.replace(/"/g, '""')}"`,
          it.language,
          it.engine,
          String(it.durationSec),
          it.createdAt,
          `"${it.text.replace(/"/g, '""')}"`,
        ].join(",")
      );
      content = [header.join(","), ...rows].join("\n");
    } else {
      content = targetItems
        .map(
          (it) =>
            `# ${it.title}\n[${it.language} | ${it.engine} | ${new Date(it.createdAt).toLocaleString()}]\n${it.text}\n`
        )
        .join("\n---\n\n");
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hinglish-transcripts.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${targetItems.length} transcript(s) as .${format}`);
  }, []);

  const clearFilters = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setEngineFilter("all");
    setLangFilter("all");
    setDateFilter("all");
    setSortBy("newest");
    setPage(1);
  }, []);

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    engineFilter !== "all" ||
    langFilter !== "all" ||
    dateFilter !== "all";

  return {
    items: filteredItems,
    rawCount: items.length,
    total,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    loading,
    error,
    searchInput,
    setSearchInput,
    debouncedSearch,
    engineFilter,
    setEngineFilter,
    langFilter,
    setLangFilter,
    dateFilter,
    setDateFilter,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    selectedIds,
    setSelectedIds,
    speakingId,
    stats,
    hasActiveFilters,
    fetchTranscripts,
    updateTranscript,
    deleteTranscripts,
    toggleSpeak,
    exportItems,
    clearFilters,
  };
}
