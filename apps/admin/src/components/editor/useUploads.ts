"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The API can only decode JPEG and PNG (the JDK has no WebP decoder).
export const ACCEPTED_TYPES = ["image/jpeg", "image/png"];
const MAX_BYTES = 100 * 1024 * 1024; // The API's multipart limit.

export type UploadItem = {
  key: string;
  file: File;
  status: "waiting" | "uploading" | "failed";
  /** 0 to 1, while uploading. */
  progress: number;
  error?: string;
};

type Batch = { done: number; total: number };

let nextKey = 0;

/**
 * Uploads files one at a time to the admin's upload route, with per-file progress. Successful files leave
 * the queue (onUploaded refreshes the photo list so they appear in the grid); failed ones stay, with their
 * error, until retried or removed.
 *
 * The queue lives in a ref so the next upload can start straight from the event that freed the slot
 * (a file added, finished, failed, retried or cancelled); the state copy is only for rendering.
 */
export function useUploads(collectionId: string, onUploaded: () => void) {
  const queue = useRef<UploadItem[]>([]);
  const [items, setItemsState] = useState<UploadItem[]>([]);
  /** Files finished in the current batch, and the batch size, for "Uploading 6 of 8". */
  const batchRef = useRef<Batch>({ done: 0, total: 0 });
  const [batch, setBatchState] = useState<Batch>({ done: 0, total: 0 });
  const current = useRef<XMLHttpRequest | null>(null);
  const onUploadedRef = useRef(onUploaded);
  useEffect(() => {
    onUploadedRef.current = onUploaded;
  }, [onUploaded]);

  const setItems = useCallback((next: UploadItem[]) => {
    queue.current = next;
    setItemsState(next);
  }, []);

  const setBatch = useCallback((next: Batch) => {
    batchRef.current = next;
    setBatchState(next);
  }, []);

  const update = useCallback((key: string, change: Partial<UploadItem>) => {
    setItems(queue.current.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }, [setItems]);

  /** pump, for its own XHR callbacks to call once a file finishes. */
  const pumpRef = useRef<() => void>(() => {});

  /** Starts the next waiting file if nothing is uploading; ends the batch when nothing is left to send. */
  const pump = useCallback(() => {
    if (current.current) return;
    const next = queue.current.find((item) => item.status === "waiting");
    if (!next) {
      setBatch({ done: 0, total: 0 });
      return;
    }

    const xhr = new XMLHttpRequest();
    current.current = xhr;
    update(next.key, { status: "uploading", progress: 0, error: undefined });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) update(next.key, { progress: event.loaded / event.total });
    };
    xhr.onload = () => {
      current.current = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        setItems(queue.current.filter((item) => item.key !== next.key));
        setBatch({ ...batchRef.current, done: batchRef.current.done + 1 });
        onUploadedRef.current();
      } else {
        update(next.key, { status: "failed", error: uploadError(xhr) });
      }
      pumpRef.current();
    };
    xhr.onerror = () => {
      current.current = null;
      update(next.key, { status: "failed", error: "The upload was interrupted. Check your connection and retry." });
      pumpRef.current();
    };

    const form = new FormData();
    form.append("file", next.file);
    xhr.open("POST", `/api/admin/collections/${encodeURIComponent(collectionId)}/photos`);
    xhr.send(form);
  }, [collectionId, setBatch, setItems, update]);

  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const add = useCallback((files: Iterable<File>) => {
    const added: UploadItem[] = [];
    for (const file of files) {
      const problem = !ACCEPTED_TYPES.includes(file.type)
        ? "Not a JPEG or PNG image."
        : file.size > MAX_BYTES
          ? "Larger than 100 MB."
          : undefined;
      added.push({ key: `upload-${nextKey++}`, file, status: problem ? "failed" : "waiting", progress: 0, error: problem });
    }
    const queued = added.filter((item) => item.status === "waiting").length;
    setBatch({ ...batchRef.current, total: batchRef.current.total + queued });
    setItems([...queue.current, ...added]);
    pump();
  }, [pump, setBatch, setItems]);

  const retry = useCallback((key: string) => {
    setBatch({ ...batchRef.current, total: batchRef.current.total + 1 });
    update(key, { status: "waiting", progress: 0, error: undefined });
    pump();
  }, [pump, setBatch, update]);

  const remove = useCallback((key: string) => {
    setItems(queue.current.filter((item) => item.key !== key));
  }, [setItems]);

  /** Stops the upload in progress and drops the files still waiting. Failed files stay to be retried. */
  const cancel = useCallback(() => {
    const xhr = current.current;
    current.current = null;
    if (xhr) {
      xhr.onload = xhr.onerror = null;
      xhr.abort();
    }
    setItems(queue.current.filter((item) => item.status === "failed"));
    setBatch({ done: 0, total: 0 });
  }, [setBatch, setItems]);

  // Don't leave an upload running if the editor is closed.
  useEffect(() => () => current.current?.abort(), []);

  const uploading = items.find((item) => item.status === "uploading");
  const progress = batch.total === 0 ? 0 : Math.min(1, (batch.done + (uploading?.progress ?? 0)) / batch.total);
  return { items, batch, progress, add, retry, remove, cancel };
}

function uploadError(xhr: XMLHttpRequest) {
  if (xhr.status === 401) return "You've been signed out. Sign in again, then retry.";
  try {
    const body = JSON.parse(xhr.responseText) as { message?: string };
    if (body.message) return body.message;
  } catch {
    // Not JSON: fall through.
  }
  return xhr.status === 413 ? "Larger than 100 MB." : "The upload failed. Retry, or try another file.";
}
