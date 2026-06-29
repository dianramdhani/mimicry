type EntryList = string[];
const managerEntry = "storybook-addon-mimicry/manager";
const previewEntry = "storybook-addon-mimicry/preview";

export async function managerEntries(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, managerEntry];
}

export async function previewAnnotations(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, previewEntry];
}
