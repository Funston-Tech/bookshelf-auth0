import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createBook, createNote } from "./library";
import { emptyLibrary } from "./schema";
import { getSnapshot, reset, subscribe, update } from "./store";
import {
  LEGACY_STORAGE_KEY,
  readLibrary,
  storageKeyFor,
} from "./storage";

class MemoryStorage implements Storage {
  private values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function arrange(t: TestContext) {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storage = new MemoryStorage();
  let unsubscribe: (() => void) | undefined;

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage },
  });

  function switchTo(subject: string) {
    unsubscribe?.();
    unsubscribe = subscribe(subject, () => {});
    const library = getSnapshot(subject);
    assert.ok(library);
    return library;
  }

  t.after(() => {
    unsubscribe?.();
    reset();
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  });

  return { storage, switchTo };
}

test("two accounts cannot read each other's local books or notes", (t) => {
  const { storage, switchTo } = arrange(t);
  const accountA = "auth0|reader-a";
  const accountB = "auth0|reader-b";

  switchTo(accountA);
  update(accountA, (current) =>
    createBook(current, {
      title: "A's private book",
      author: "Reader A",
      status: "reading",
    }),
  );
  const bookA = getSnapshot(accountA)?.books.find(
    (book) => book.title === "A's private book",
  );
  assert.ok(bookA);
  update(accountA, (current) =>
    createNote(current, {
      bookId: bookA.id,
      body: "A's private note",
      page: 12,
    }),
  );

  const libraryB = switchTo(accountB);
  assert.equal(getSnapshot(accountA), null);
  assert.equal(
    libraryB.books.some((book) => book.title === "A's private book"),
    false,
  );
  assert.equal(
    libraryB.notes.some((note) => note.body === "A's private note"),
    false,
  );

  update(accountB, (current) =>
    createBook(current, {
      title: "B's private book",
      author: "Reader B",
      status: "want-to-read",
    }),
  );

  const libraryA = switchTo(accountA);
  assert.equal(
    libraryA.books.some((book) => book.title === "A's private book"),
    true,
  );
  assert.equal(
    libraryA.notes.some((note) => note.body === "A's private note"),
    true,
  );
  assert.equal(
    libraryA.books.some((book) => book.title === "B's private book"),
    false,
  );

  assert.notEqual(storageKeyFor(accountA), storageKeyFor(accountB));
  assert.notEqual(
    storage.getItem(storageKeyFor(accountA)),
    storage.getItem(storageKeyFor(accountB)),
  );
  assert.equal(
    readLibrary(accountB)?.books.some(
      (book) => book.title === "A's private book",
    ),
    false,
  );
});

test("the existing reading list moves only to the first account", (t) => {
  const { storage, switchTo } = arrange(t);
  const existing = createBook(emptyLibrary(), {
    title: "My existing book",
    author: "Original Author",
    status: "reading",
  });
  storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(existing));

  const firstAccount = switchTo("auth0|first-reader");
  assert.equal(
    firstAccount.books.some((book) => book.title === "My existing book"),
    true,
  );
  assert.equal(storage.getItem(LEGACY_STORAGE_KEY), null);

  const secondAccount = switchTo("auth0|second-reader");
  assert.equal(
    secondAccount.books.some((book) => book.title === "My existing book"),
    false,
  );

  const firstAgain = switchTo("auth0|first-reader");
  assert.equal(
    firstAgain.books.some((book) => book.title === "My existing book"),
    true,
  );
});
