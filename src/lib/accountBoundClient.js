import { createClient } from "@supabase/supabase-js";
import { AccountChangedError, sessionIdentity } from "./accountCache.js";

/** Data/Storage client without a second persisted auth session. Its credentials
 * come from the shared auth client, checked before and after token resolution.
 * A retired scope can never acquire the next account's credentials.
 */
export function createAccountBoundClient({ url, key, auth, scope, fetchImpl = globalThis.fetch }) {
  const readSession = async () => {
    scope.assertCurrent();
    const result = await auth.getSession();
    scope.assertCurrent();
    if (result.error) throw result.error;
    if (sessionIdentity(result.data?.session) !== scope.identity) throw new AccountChangedError();
    return result;
  };
  const client = createClient(url, key, {
    accessToken: async () => {
      // The SDK also requests a token for its idle Realtime client at creation.
      if (!scope.isCurrent()) return null;
      try {
        const result = await readSession();
        return result.data?.session?.access_token ?? null;
      } catch (error) {
        // An idle Realtime token lookup may finish after retirement. Returning
        // null here is safe: the transport independently rejects retired scopes.
        if (!scope.isCurrent()) return null;
        throw error;
      }
    },
    global: { fetch: async (input, init) => {
      scope.assertCurrent();
      const signal = init?.signal
        ? AbortSignal.any([scope.signal, init.signal]) : scope.signal;
      const response = await fetchImpl(input, { ...init, signal });
      // Some transports ignore abort. Do not consume their late result.
      if (!scope.isCurrent()) {
        void response.body?.cancel().catch(() => {});
        scope.assertCurrent();
      }
      return response;
    } },
  });
  // Only read-only auth calls belong in the adapter. Login/logout keep using
  // the original shared client, so there is one persisted session/refresh loop.
  const guardedAuth = {
    getSession: readSession,
    async getUser() {
      const session = await readSession();
      const result = await auth.getUser(session.data?.session?.access_token);
      scope.assertCurrent();
      if (result.data?.user && sessionIdentity({ user: result.data.user }) !== scope.identity)
        throw new AccountChangedError();
      return result;
    },
  };
  return new Proxy(client, {
    get(target, property) {
      if (property === "auth") return guardedAuth;
      if (property === "assertCurrentAccount") return scope.assertCurrent;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
