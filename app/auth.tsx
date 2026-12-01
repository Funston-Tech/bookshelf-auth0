"use client";

import { Auth0Provider, useAuth0 } from "@auth0/auth0-react";
import { LibraryProvider } from "@/store";

const domain = process.env.NEXT_PUBLIC_AUTH0_DOMAIN;
const clientId = process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID;

function SignInPrompt({ error }: { error?: string }) {
  const { loginWithRedirect } = useAuth0();

  function signIn() {
    void loginWithRedirect({
      appState: { returnTo: window.location.pathname },
    });
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Reading list</h1>
      <p className="mt-4 text-sm text-gray-600">
        Sign in to open your books and notes. Your library stays in this
        browser and is kept separate for each account.
      </p>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={signIn}
        className="mt-6 rounded bg-black px-4 py-2 text-sm text-white"
      >
        Sign in
      </button>
    </main>
  );
}

function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, error, user, logout } = useAuth0();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <p className="text-sm text-gray-500">Checking your session…</p>
      </main>
    );
  }

  if (error) {
    return <SignInPrompt error={error.message} />;
  }

  if (!isAuthenticated) {
    return <SignInPrompt />;
  }

  if (!user?.sub) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <p role="alert" className="text-sm text-red-700">
          The signed-in account does not have a subject identifier.
        </p>
      </main>
    );
  }

  const accountName = user.name ?? user.email ?? "Your account";

  return (
    <LibraryProvider key={user.sub} subject={user.sub}>
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-6 py-3 text-sm">
          <span className="truncate text-gray-600">{accountName}</span>
          <button
            type="button"
            onClick={() =>
              void logout({
                logoutParams: { returnTo: window.location.origin },
              })
            }
            className="shrink-0 underline"
          >
            Sign out
          </button>
        </div>
      </header>
      {children}
    </LibraryProvider>
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!domain || !clientId) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-2xl font-semibold">Reading list</h1>
        <p className="mt-4 text-sm text-gray-600">
          Add your Auth0 domain and client ID to <code>.env.local</code>, then
          restart the app. See the README for the required public settings.
        </p>
      </main>
    );
  }

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri:
          typeof window === "undefined" ? undefined : window.location.origin,
      }}
    >
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Auth0Provider>
  );
}
