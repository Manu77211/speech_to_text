"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranscripts } from "@/hooks/useTranscripts";
import { StatsCards } from "@/components/StatsCards";
import { FilterBar } from "@/components/FilterBar";
import { TranscriptTable } from "@/components/TranscriptTable";
import { TranscriptCard } from "@/components/TranscriptCard";
import { TranscriptSheet } from "@/components/TranscriptSheet";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ListSkeleton } from "@/components/Skeletons";
import type { TranscriptItem } from "@/types/transcript";

export default function DashboardPage() {
  const t = useTranscripts();
  const [activeSheetItem, setActiveSheetItem] = useState<TranscriptItem | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);

  const handleCopy = async (item: TranscriptItem) => {
    await navigator.clipboard.writeText(item.text);
    toast.success("Copied transcript to clipboard");
  };

  const toggleSelect = (id: string) => {
    t.setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const allSelected =
      t.items.length > 0 && t.items.every((it) => t.selectedIds.includes(it.id));
    if (allSelected) {
      t.setSelectedIds([]);
    } else {
      t.setSelectedIds(t.items.map((it) => it.id));
    }
  };

  const selectedItems = t.items.filter((it) => t.selectedIds.includes(it.id));

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text)]">
          Transcription History
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Search, edit, export, and play back your saved multilingual recordings.
        </p>
      </div>

      {/* Stats */}
      <StatsCards
        loading={t.loading && t.rawCount === 0}
        totalCount={t.stats.totalCount}
        totalWords={t.stats.totalWords}
        totalDurationSec={t.stats.totalDurationSec}
        topEngine={t.stats.topEngine}
      />

      {/* Filter Toolbar */}
      <FilterBar
        searchInput={t.searchInput}
        onSearchChange={t.setSearchInput}
        engineFilter={t.engineFilter}
        onEngineFilterChange={t.setEngineFilter}
        langFilter={t.langFilter}
        onLangFilterChange={t.setLangFilter}
        dateFilter={t.dateFilter}
        onDateFilterChange={t.setDateFilter}
        sortBy={t.sortBy}
        onSortByChange={t.setSortBy}
        viewMode={t.viewMode}
        onViewModeChange={t.setViewMode}
        onExportCsv={() => t.exportItems(t.items, "csv")}
        onExportTxt={() => t.exportItems(t.items, "txt")}
        onRefresh={t.fetchTranscripts}
        loading={t.loading}
      />

      {/* Main Content */}
      {t.error ? (
        <EmptyState
          variant="error"
          errorMessage={t.error}
          onRetry={t.fetchTranscripts}
        />
      ) : t.loading ? (
        <ListSkeleton mode={t.viewMode} />
      ) : t.items.length === 0 ? (
        <EmptyState
          variant={t.hasActiveFilters ? "no-results" : "empty"}
          onClearFilters={t.clearFilters}
        />
      ) : t.viewMode === "table" ? (
        <TranscriptTable
          items={t.items}
          searchQuery={t.debouncedSearch}
          selectedIds={t.selectedIds}
          speakingId={t.speakingId}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAll}
          onOpenSheet={setActiveSheetItem}
          onCopy={handleCopy}
          onToggleSpeak={t.toggleSpeak}
          onDownload={(it) => t.exportItems([it], "txt")}
          onDelete={(it) => setPendingDeleteIds([it.id])}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {t.items.map((item) => (
            <TranscriptCard
              key={item.id}
              item={item}
              searchQuery={t.debouncedSearch}
              selected={t.selectedIds.includes(item.id)}
              isSpeaking={t.speakingId === item.id}
              onToggleSelect={() => toggleSelect(item.id)}
              onOpenSheet={() => setActiveSheetItem(item)}
              onCopy={() => handleCopy(item)}
              onToggleSpeak={() => t.toggleSpeak(item)}
              onDownload={() => t.exportItems([item], "txt")}
              onDelete={() => setPendingDeleteIds([item.id])}
            />
          ))}
        </div>
      )}

      {/* Pagination & Page Size */}
      {!t.error && t.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[var(--muted)]">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              aria-label="Page size"
              value={t.pageSize}
              onChange={(e) => {
                t.setPageSize(Number(e.target.value));
                t.setPage(1);
              }}
              className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text)]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>
              Page {t.page} of {t.totalPages} ({t.total} total)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={t.page <= 1}
              onClick={() => t.setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={t.page >= t.totalPages}
              onClick={() => t.setPage((p) => Math.min(t.totalPages, p + 1))}
              aria-label="Next page"
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {t.selectedIds.length > 0 && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
          <span className="text-xs font-medium text-[var(--text)]">
            {t.selectedIds.length} selected
          </span>
          <button
            type="button"
            onClick={() => t.exportItems(selectedItems, "txt")}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text)] hover:opacity-80"
          >
            <Download size={12} />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => setPendingDeleteIds(t.selectedIds)}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
          >
            <Trash2 size={12} />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Right-Side Edit Sheet */}
      <TranscriptSheet
        item={activeSheetItem}
        onClose={() => setActiveSheetItem(null)}
        onSave={t.updateTranscript}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDeleteIds && pendingDeleteIds.length > 0)}
        title={
          pendingDeleteIds && pendingDeleteIds.length > 1
            ? `Delete ${pendingDeleteIds.length} transcripts?`
            : "Delete transcript?"
        }
        description="This action permanently removes the selected transcript(s) from PostgreSQL and cannot be undone."
        onCancel={() => setPendingDeleteIds(null)}
        onConfirm={() => {
          if (pendingDeleteIds) t.deleteTranscripts(pendingDeleteIds);
          setPendingDeleteIds(null);
        }}
      />
    </div>
  );
}
