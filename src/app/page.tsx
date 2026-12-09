"use client";

import { useRecorder } from "@/hooks/useRecorder";
import { EngineSelector } from "@/components/EngineSelector";
import { LanguageChips } from "@/components/LanguageChips";
import { MicButton } from "@/components/MicButton";
import { Waveform } from "@/components/Waveform";
import { StatusPill } from "@/components/StatusPill";
import { TranscriptPanel } from "@/components/TranscriptPanel";

export default function RecordPage() {
  const rec = useRecorder();

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text)]">
            Voice Studio
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Speak naturally in Hindi, English, or Hinglish and save to your database.
          </p>
        </div>
      </div>

      {/* Two-Column Desktop / Stacked Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Recorder Card */}
        <section
          aria-label="Recorder controls"
          className="lg:col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs space-y-5"
        >
          <EngineSelector
            value={rec.engine}
            onChange={(next) => {
              if (rec.isListening) rec.stopRecording();
              rec.setEngine(next);
            }}
            health={rec.whisperHealth}
            disabled={rec.isListening}
          />

          <LanguageChips
            value={rec.lang}
            onChange={(next) => {
              if (rec.isListening) rec.stopRecording();
              rec.setLang(next);
            }}
            disabled={rec.isListening}
          />

          <div className="border-t border-[var(--border)] pt-4 flex flex-col items-center gap-4">
            <StatusPill
              status={rec.status}
              processing={rec.processing}
              errorMsg={rec.errorMsg}
            />

            <MicButton
              status={rec.status}
              processing={rec.processing}
              elapsed={rec.elapsed}
              onClick={rec.toggleRecording}
            />

            <div className="w-full">
              <Waveform level={rec.audioLevel} active={rec.isListening} />
            </div>
          </div>
        </section>

        {/* Right Column: Transcript Panel */}
        <div className="lg:col-span-7">
          <TranscriptPanel
            title={rec.title}
            onTitleChange={rec.setTitle}
            lang={rec.lang}
            finalText={rec.finalText}
            interimText={rec.interimText}
            wordCount={rec.wordCount}
            charCount={rec.charCount}
            elapsed={rec.elapsed}
            saving={rec.saving}
            onCopy={rec.handleCopy}
            onClear={rec.handleClear}
            onDownload={rec.handleDownload}
            onSave={rec.handleSave}
          />
        </div>
      </div>
    </div>
  );
}
