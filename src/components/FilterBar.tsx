"use client";

import {
  Search,
  LayoutGrid,
  Table2,
  Download,
  RefreshCw,
  X,
} from "lucide-react";
import type { DateRange, SortBy, ViewMode } from "@/hooks/useTranscripts";

interface FilterBarProps {
  searchInput: string;
  onSearchChange: (val: string) => void;
  engineFilter: string;
  onEngineFilterChange: (val: string) => void;
  langFilter: string;
  onLangFilterChange: (val: string) => void;
  dateFilter: DateRange;
  onDateFilterChange: (val: DateRange) => void;
  sortBy: SortBy;
  onSortByChange: (val: SortBy) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onExportCsv: () => void;
  onExportTxt: () => void;
  onRefresh: () => void;
  loading: boolean;
}

export function FilterBar({
  searchInput,
  onSearchChange,
  engineFilter,
  onEngineFilterChange,
  langFilter,
  onLangFilterChange,
  dateFilter,
  onDateFilterChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  onExportCsv,
  onExportTxt,
  onRefresh,
  loading,
}: FilterBarProps) {
  const selectClass =
    "h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-0">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search transcripts by title or content..."
            aria-label="Search transcripts"
            className="w-full h-9 pl-9 pr-8 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)]"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* View Toggle + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5"
          >
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <Table2 size={13} />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("cards")}
              aria-label="Cards view"
              aria-pressed={viewMode === "cards"}
              className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium transition-colors ${
                viewMode === "cards"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <LayoutGrid size={13} />
              <span>Cards</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExportCsv}
            title="Export CSV"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onExportTxt}
            title="Export TXT"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
          >
            <Download size={13} />
            <span>TXT</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh transcripts"
            title="Refresh"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by engine"
          value={engineFilter}
          onChange={(e) => onEngineFilterChange(e.target.value)}
          className={selectClass}
        >
          <option value="all">All Engines</option>
          <option value="whisper">Whisper AI</option>
          <option value="browser">Browser Speech</option>
        </select>

        <select
          aria-label="Filter by language"
          value={langFilter}
          onChange={(e) => onLangFilterChange(e.target.value)}
          className={selectClass}
        >
          <option value="all">All Languages</option>
          <option value="hi-en">Hinglish</option>
          <option value="hi-IN">Hindi (hi-IN)</option>
        </select>

        <select
          aria-label="Filter by date range"
          value={dateFilter}
          onChange={(e) => onDateFilterChange(e.target.value as DateRange)}
          className={selectClass}
        >
          <option value="all">All Time</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>

        <select
          aria-label="Sort transcripts"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as SortBy)}
          className={selectClass}
        >
          <option value="newest">Sort: Newest</option>
          <option value="oldest">Sort: Oldest</option>
          <option value="longest">Sort: Longest</option>
        </select>
      </div>
    </div>
  );
}
