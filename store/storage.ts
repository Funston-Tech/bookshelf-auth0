import type { Book, Library, Note } from "./schema";

/**
 * The only place in the app that touches persistence.
 *
 * Each authenticated subject gets a separate localStorage key. Books and notes
 * remain in this browser; the authentication service never receives them.
 */

export const LEGACY_STORAGE_KEY = "bookshelf.library.v1";
const STORAGE_KEY_PREFIX = "bookshelf.library.v2";

export function storageKeyFor(subject: string): string {
  if (!subject) throw new Error("A subject is required to open a library.");
  return `${STORAGE_KEY_PREFIX}.${encodeURIComponent(subject)}`;
}

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readKey(key: string): Library | null {
  const storage = browserStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(key);
    return raw ? parseLibrary(JSON.parse(raw)) : null;
  } catch {
    // Corrupt or unavailable storage is treated as an empty shelf. The app can
    // still keep changes in memory for the current session.
    return null;
  }
}

/** Reads only the library belonging to this authenticated subject. */
export function readLibrary(subject: string): Library | null {
  return readKey(storageKeyFor(subject));
}

/** Reads the unscoped library written by earlier versions of the app. */
export function readLegacyLibrary(): Library | null {
  return readKey(LEGACY_STORAGE_KEY);
}

export function writeLibrary(subject: string, library: Library): boolean {
  const storage = browserStorage();
  if (!storage) return false;

  try {
    storage.setItem(storageKeyFor(subject), JSON.stringify(library));
    return true;
  } catch {
    // Quota exceeded, or storage disabled in this browser. The app keeps
    // working for this session and loses everything on reload.
    return false;
  }
}

/** Removes the old key only after its contents have been saved for a subject. */
export function clearLegacyLibrary(): void {
  try {
    browserStorage()?.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // A later visit can retry the migration if browser storage is unavailable.
  }
}

/**
 * Storage is untrusted — it may have been written by an older version of the
 * app. Rows that do not look right are dropped rather than repaired.
 */
export function parseLibrary(value: unknown): Library {
  const source = (value ?? {}) as Record<string, unknown>;
  const rows = (input: unknown) => (Array.isArray(input) ? input : []);

  return {
    books: rows(source.books).flatMap((row: Record<string, unknown>) =>
      typeof row?.id === "number" &&
      typeof row.title === "string" &&
      typeof row.author === "string"
        ? [
            {
              id: row.id,
              title: row.title,
              author: row.author,
              status: typeof row.status === "string" ? row.status : "want-to-read",
              rating: typeof row.rating === "number" ? row.rating : null,
              addedAt: typeof row.addedAt === "string" ? row.addedAt : "",
            } satisfies Book,
          ]
        : [],
    ),
    notes: rows(source.notes).flatMap((row: Record<string, unknown>) =>
      typeof row?.id === "number" &&
      typeof row.bookId === "number" &&
      typeof row.body === "string"
        ? [
            {
              id: row.id,
              bookId: row.bookId,
              body: row.body,
              page: typeof row.page === "number" ? row.page : null,
              createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
            } satisfies Note,
          ]
        : [],
    ),
  };
}
