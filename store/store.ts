import type { Library } from "./schema";
import { seedLibrary } from "./seed";
import {
  clearLegacyLibrary,
  readLegacyLibrary,
  readLibrary,
  writeLibrary,
} from "./storage";

type Snapshot = {
  subject: string;
  library: Library;
};

/**
 * The active subject's library as an external store. A snapshot is visible only
 * to callers asking for the same subject, so an account change cannot briefly
 * expose the previous account's books.
 */
let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribe(subject: string, listener: () => void): () => void {
  listeners.add(listener);

  if (snapshot?.subject !== subject) {
    const stored = readLibrary(subject);
    const legacy = stored ? null : readLegacyLibrary();
    const library = stored ?? legacy ?? seedLibrary();

    snapshot = { subject, library };

    if (!stored) {
      const persisted = writeLibrary(subject, library);
      if (legacy && persisted) clearLegacyLibrary();
    }
  }

  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(subject: string): Library | null {
  return snapshot?.subject === subject ? snapshot.library : null;
}

export function getServerSnapshot(): Library | null {
  return null;
}

/** Applies a change only to the active subject's library. */
export function update(
  subject: string,
  change: (library: Library) => Library,
): void {
  if (snapshot?.subject !== subject) return;

  const library = change(snapshot.library);
  snapshot = { subject, library };
  writeLibrary(subject, library);
  emit();
}

/** Test seam: forget everything this module is holding. */
export function reset(): void {
  snapshot = null;
  listeners.clear();
}
