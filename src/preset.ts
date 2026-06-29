import { createRequire } from "node:module";

type EntryList = string[];
const require = createRequire(import.meta.url);

export async function managerEntries(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, require.resolve("./manager")];
}

export async function previewAnnotations(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, require.resolve("./preview")];
}
