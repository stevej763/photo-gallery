"use client";

import { useRef, useState } from "react";
import { Upload } from "../icons";
import { ACCEPTED_TYPES } from "./useUploads";

/** Drag files in, or browse for them. Many at once. */
export function DropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function onDrop(event: React.DragEvent) {
    event.preventDefault();
    setOver(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) onFiles(files);
  }

  return (
    <div
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={onDrop}
      className={`flex flex-wrap items-center justify-center gap-4 rounded-card border-2 border-dashed p-7 text-center transition-colors ${
        over ? "border-accent bg-accent-soft" : "border-field-border bg-card"
      }`}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Upload size={22} />
      </span>
      <div className="text-left">
        <p className="text-base font-medium">
          Drop photos here, or{" "}
          <button type="button" onClick={() => inputRef.current?.click()} className="text-accent underline underline-offset-2">
            browse
          </button>
        </p>
        <p className="mt-1 text-sm text-muted">JPEG, PNG or WebP. Add as many as you like at once.</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_TYPES.join(",")}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
    </div>
  );
}

/** "Uploading 6 of 8", the overall bar, and Cancel. */
export function UploadProgress({ current, total, progress, onCancel }: {
  current: number;
  total: number;
  progress: number;
  onCancel: () => void;
}) {
  const percent = Math.round(progress * 100);
  return (
    <div className="mt-4 flex items-center gap-3 rounded-control border border-line bg-card px-4 py-1.5 text-sm">
      <span className="font-medium whitespace-nowrap" aria-live="polite">Uploading {current} of {total}</span>
      <span
        role="progressbar"
        aria-label="Upload progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 rounded-[3px] bg-track"
      >
        <span className="block h-1.5 rounded-[3px] bg-accent transition-[width]" style={{ width: `${percent}%` }} />
      </span>
      <button type="button" onClick={onCancel} className="btn btn-ghost text-sm text-muted">Cancel</button>
    </div>
  );
}
