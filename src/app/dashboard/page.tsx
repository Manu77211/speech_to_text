"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Search, RefreshCw, Mic, FileText } from "lucide-react";
import { TranscriptCard } from "@/components/TranscriptCard";
import { Toast, useToast } from "@/components/Toast";

interface Transcript {
  id: string;
  title: string;
  text: string;
  language: string;
  engine: string;
  durationSec: number;
  createdAt: string;
}

interface ApiResponse {
  items: Transcript[];
  total: number;
  page: number;
  totalPages: number;
}

function CardSkeleton() {
  return (
    <div className="bg-white dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 flex flex-col gap-4 animate-pulse">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-3.5 bg-neutral-200 dark:bg-neutral-700 rounded-full w-2/3" />
          <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded-full w-1/3" />
        </div>
        <div className="flex gap-1.5">
          <div className="h-5 w-16 bg-neutral-100 dark:bg-neutral-800 rounded-full" />
          <div className="h-5 w-10 bg-neutral-100 dark:bg-neutral-800 rounded-full" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded-full w-full" />
        <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded-full w-5/6" />
        <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded-full w-3/4" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [items, setItems] = useState<Transcript[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const { toasts, addToast, dismiss } = useToast();
  const addToastRef = useRef(addToast);
  useEffect(() => { addToastRef.current = addToast; });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function fetchData(q: string, p: number, append = false) {
    if (!append) setLoading(true);
    else setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/transcripts?search=${encodeURIComponent(q)}&page=${p}&limit=10`
      );
      const data: ApiResponse = await res.json();
      setItems((prev) => (append ? [...prev, ...data.items] : data.items));
      setTotal(data.total);
      setPage(data.page);
      setTotalPages(data.totalPages);
    } catch {
      addToastRef.current("Failed to load transcripts", "error");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  // Single mount fetch
  useEffect(() => {
    fetchData("", 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchData(value, 1), 400);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/transcripts/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((t) => t.id !== id));
    setTotal((prev) => prev - 1);
  };

  const handleUpdate = async (id: string, data: { title?: string; text?: string }) => {
    const res = await fetch(`/api/transcripts/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const updated: Transcript = await res.json();
    setItems((prev) => prev.map((t) => (t.id === id ? updated : t)));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 animate-fade-in-up">
      <Toast toasts={toasts} onDismiss={dismiss} />

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
            Transcripts
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5">
            <FileText size={13} />
            {loading ? "Loading…" : `${total} saved recording${total !== 1 ? "s" : ""}`}
          </p>
        </div>
        <button
          onClick={() => fetchData(search, 1)}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search
          size={15}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
        />
        <input
          type="text"
          placeholder="Search transcripts by text or title…"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900/60 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-shadow"
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-24 gap-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
            <Mic size={28} className="text-neutral-400 dark:text-neutral-500" />
          </div>
          <div>
            <p className="text-base font-medium text-neutral-700 dark:text-neutral-300">
              {search ? "No results found" : "No transcripts yet"}
            </p>
            <p className="text-sm text-neutral-400 dark:text-neutral-500 mt-1">
              {search
                ? `No transcripts match "${search}"`
                : "Record your first Hinglish sentence to get started."}
            </p>
          </div>
          {!search && (
            <Link
              href="/"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
            >
              <Mic size={15} />
              Start your first recording
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-4">
            {items.map((t) => (
              <TranscriptCard
                key={t.id}
                transcript={t}
                onDelete={handleDelete}
                onUpdate={handleUpdate}
                onToast={addToast}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="mt-6 text-center">
              <button
                onClick={() => fetchData(search, page + 1, true)}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                {loadingMore ? "Loading…" : `Load more (${total - items.length} remaining)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
