/** Every key this app writes starts with this prefix (CV, ledger, preferences). */
export const STORAGE_PREFIX = "ai-cv-coach.";

type Store = Pick<Storage, "length" | "key" | "removeItem">;

/** Removes everything this app stored on this device. Returns how many keys were removed. */
export const wipeLocalData = (store: Store | undefined): number => {
  if (!store) return 0;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k?.startsWith(STORAGE_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
  return keys.length;
};
