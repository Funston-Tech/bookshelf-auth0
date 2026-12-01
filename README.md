# Bookshelf

A small app for tracking books I want to read, am reading, and have finished.
Each book can have notes attached to it with an optional page number.

Built with Next.js and the Auth0 React SDK. Sign-in and sign-out use Auth0's
hosted flow. Books and notes live only in the browser's `localStorage`; there
is no application API or remote book storage.

## Setup

Install the locked dependencies and create a local configuration file:

```bash
npm ci
cp .env.example .env.local
```

In the Auth0 Dashboard, create an application with the **Single Page Web
Application** type. On its Settings page, add `http://localhost:3000` to all
three fields:

- Allowed Callback URLs
- Allowed Logout URLs
- Allowed Web Origins

Copy the application's Domain and Client ID into `.env.local`:

```dotenv
NEXT_PUBLIC_AUTH0_DOMAIN=your-tenant.us.auth0.com
NEXT_PUBLIC_AUTH0_CLIENT_ID=your-auth0-client-id
```

These are public client settings. The app does not use a client secret. If the
app runs on another origin or port, use that origin in the three Auth0 fields.

Start the app and open http://localhost:3000:

```bash
npm run dev
```

The first account to open an existing installation keeps its current reading
list: the old unscoped library is saved under that account's subject and the
old key is removed. A new account gets its own starter shelf.

## Local libraries

Every library is stored under a key derived from the Auth0 `sub` claim. The
shelf cannot be opened before that claim is available, and a change of account
also changes the active storage key. Signing out does not delete either
account's local books or notes. Clearing the browser's site data does.

Book data is not sent to Auth0. It remains specific to this browser and
origin, and is not copied to other devices.

To check account separation by hand in one browser:

1. Sign in to one account and add a distinctive book or note.
2. Sign out, then sign in to a second account. The first account's entry is not
   shown. Add a different entry for the second account.
3. Sign out and return to the first account. Its entry is still there, and the
   second account's entry is not shown.

## Layout

- `app/auth.tsx` — Auth0 configuration, sign-in, sign-out, and the account gate
- `app/page.tsx` — the list
- `app/books/new` — add a book
- `app/books/[id]` — one book and its notes
- `store/index.tsx` — the provider and the functions pages call
- `store/store.ts` — the active account's library as an external store
- `store/library.ts` — every change the app can make, as pure functions
- `store/schema.ts` — the two shapes (`Book`, `Note`)
- `store/storage.ts` — subject-derived keys and the only `localStorage` access
- `store/store.test.ts` — account isolation and existing-library migration

## Checks

The following checks were run from the repository root:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The tests include the two-account scenario above, using separate Auth0-style
subjects against the same browser storage. They also check that the original
reading list is retained by only the first account after the storage change.
