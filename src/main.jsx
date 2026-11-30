import { StrictMode, useState, useEffect, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import "./index.css";
import { initDB, fetchExploreFilterOptions } from "./db";
import App from "./App.jsx";
import { getSupabase } from "./lib/supabaseClient.js";
import { accountCache } from "./lib/accountCache.js";
import { AccountCacheContext } from "./lib/AccountCacheContext.jsx";

/** Keep in sync with ExplorePage FILTER_OPTIONS_STALE_MS */
const FILTER_OPTIONS_STALE_MS = 30 * 60 * 1000;

const useSupabase =
  import.meta.env.VITE_USE_SUPABASE === "true" &&
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_ANON_KEY;

const requireEmailAuth =
  useSupabase && import.meta.env.VITE_REQUIRE_EMAIL_AUTH === "true";

/**
 * Phase 5 (explore-supabase-performance): warm `["filterOptions","explore"]` off the critical path
 * so first paint / router mount are not contending with the filter-options network call.
 */
function scheduleExploreFilterOptionsPrefetch(queryClient) {
  let cancelled = false;
  let idleId;
  let frameId;
  const run = () => {
    if (cancelled) return;
    void queryClient.prefetchQuery({
      queryKey: ["filterOptions", "explore"],
      queryFn: fetchExploreFilterOptions,
      staleTime: FILTER_OPTIONS_STALE_MS,
    });
  };
  if (typeof requestIdleCallback === "function") {
    idleId = requestIdleCallback(run, { timeout: useSupabase ? 2500 : 4000 });
  } else {
    frameId = requestAnimationFrame(() => {
      frameId = requestAnimationFrame(run);
    });
  }
  return () => {
    cancelled = true;
    if (idleId != null) cancelIdleCallback(idleId);
    if (frameId != null) cancelAnimationFrame(frameId);
  };
}

function Root() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const scope = useSyncExternalStore(accountCache.subscribe, accountCache.getSnapshot);
  const queryClient = scope.queryClient;

  useEffect(() => {
    if (!useSupabase) {
      accountCache.update(null);
      return;
    }
    try {
      return accountCache.connect(getSupabase().auth);
    } catch (err) {
      setError(err?.message || String(err));
    }
  }, [accountCache]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setError("Load timed out (30s). Check the browser console for errors.");
    }, 30000);
    let cancelled = false;
    initDB()
      .then(() => {
        clearTimeout(timeout);
        if (cancelled) return;
        setReady(true);
      })
      .catch((err) => {
        clearTimeout(timeout);
        if (cancelled) return;
        console.error("initDB error:", err);
        setError(err?.message || String(err));
      });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!ready || !scope.ready) return;
    if (requireEmailAuth && !scope.identity.startsWith("member:")) return;
    return scheduleExploreFilterOptionsPrefetch(queryClient);
  }, [ready, scope.ready, scope.identity, queryClient]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md mx-auto text-center p-8">
          <div className="text-green-600 text-5xl mb-4">!</div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">
            Failed to load database
          </h1>
          <p className="text-sm text-gray-600 mb-4">{error}</p>
          <p className="text-xs text-gray-500 mb-4">
            If the app still fails to load, try an incognito window or disable browser extensions.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-green-600 text-white rounded text-sm font-medium hover:bg-green-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!ready || !scope.ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block w-10 h-10 border-4 border-green-600 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-gray-600 text-sm">Loading Tropius Maximus...</p>
          <p className="text-gray-400 text-xs mt-1">
            {useSupabase
              ? "Connecting to Supabase…"
              : "Initializing DuckDB-WASM and loading card data"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <QueryClientProvider key={scope.generation} client={queryClient}>
        <AccountCacheContext.Provider value={useSupabase ? scope.identity : null}>
          <App />
          <Toaster position="top-right" closeButton richColors />
        </AccountCacheContext.Provider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
