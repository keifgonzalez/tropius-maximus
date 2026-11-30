import { createContext, useContext } from "react";
import { accountCache, accountStorageKey } from "./accountCache.js";
import { useMemo } from "react";

export const AccountCacheContext = createContext(null);

export function useAccountStorageKey(base) {
  return accountStorageKey(base, useContext(AccountCacheContext));
}

export function useAccountOperationScope() {
  const identity = useContext(AccountCacheContext);
  return useMemo(() => identity ? accountCache.capture() : {
    isCurrent: () => true, assertCurrent() {}, guard: (fn) => fn,
  }, [identity]);
}
