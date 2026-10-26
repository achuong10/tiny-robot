export type Preferences = Readonly<{ version: 1; modelId: string | null }>;
export const emptyPreferences: Preferences = { version: 1, modelId: null };
export function parsePreferences(json: string | null, catalog: readonly string[]): { value: Preferences; notice: string | null } {
  if (json === null) return { value: emptyPreferences, notice: null };
  try {
    const v: unknown = JSON.parse(json);
    if (typeof v === "object" && v !== null && "version" in v && v.version === 1 && "modelId" in v &&
        (v.modelId === null || (typeof v.modelId === "string" && catalog.includes(v.modelId))))
      return { value: { version: 1, modelId: v.modelId }, notice: null };
  } catch { /* explicit recovery notice below */ }
  return { value: emptyPreferences, notice: "Saved model choice was unavailable or invalid. Choose a model again." };
}

// Invoke promises can arrive out of order. One queue preserves the order of
// snapshots, including after an earlier write fails.
export function writeQueue<N extends string>(write: (name: N, json: string) => Promise<void>) {
  let tail: Promise<void> = Promise.resolve();
  return (name: N, value: unknown): Promise<void> => {
    const json = JSON.stringify(value);
    const next = tail.catch(() => {}).then(() => write(name, json));
    tail = next;
    return next;
  };
}
