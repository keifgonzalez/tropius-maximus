import { QueryClient } from "@tanstack/react-query";

export function sessionIdentity(session) {
  if (!session?.user?.id) return "signed-out";
  return `${session.user.is_anonymous ? "anonymous" : "member"}:${session.user.id}`;
}

export class AccountChangedError extends Error {
  constructor() {
    super("Your sign-in changed. Reopen this page before continuing.");
    // SDK transports recognize cancellation by name and must not retry it.
    this.name = "AbortError";
    this.code = "ACCOUNT_CHANGED";
  }
}

/** An account owns an entire cache and mounted app, including local editor state.
 * Rotate even on A -> signed-out -> A. Token refresh for A keeps its cache.
 * Callback is synchronous: never await Supabase auth inside its auth listener.
 */
export function createAccountCache() {
  const createClient = () => new QueryClient({
    defaultOptions: { queries: { staleTime: 5 * 60_000, retry: 1 } },
  });
  const makeState = (ready, account, generation) => {
    const controller = new AbortController();
    const scope = { ready, identity: account, generation, queryClient: createClient(),
      signal: controller.signal,
      isCurrent: () => state === scope && ready && !controller.signal.aborted,
      assertCurrent() { if (!scope.isCurrent()) throw new AccountChangedError(); },
      guard(fn) { scope.assertCurrent(); return fn; },
      retire: () => controller.abort(new AccountChangedError()),
    };
    return scope;
  };
  let state = makeState(false, null, 0);
  const listeners = new Set();

  function update(session) {
    const nextIdentity = sessionIdentity(session);
    if (state.ready && nextIdentity === state.identity) return;
    const previous = state.queryClient;
    state.retire();
    // Cancel before clearing so outstanding query results cannot repopulate the
    // retired cache. A fresh client also isolates unabortable old requests.
    void previous.cancelQueries();
    previous.clear();
    state = makeState(true, nextIdentity, state.generation + 1);
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => state,
    capture() { state.assertCurrent(); return state; },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update,
    connect(auth) {
      let active = true;
      let observedEvent = false;
      const { data } = auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        observedEvent = true;
        update(session);
      });
      void auth.getSession().then(({ data: result, error }) => {
        // A delayed bootstrap read must never overwrite a newer auth event.
        if (active && !observedEvent) update(error ? null : result?.session);
      }).catch(() => {
        if (active && !observedEvent) update(null);
      });
      return () => {
        active = false;
        data.subscription.unsubscribe();
      };
    },
  };
}

export const accountCache = createAccountCache();

/** Unknown-owner legacy state is left intact but never assigned to a new member. */
export function accountStorageKey(base, accountIdentity) {
  return accountIdentity ? `${base}:${encodeURIComponent(accountIdentity)}` : base;
}
