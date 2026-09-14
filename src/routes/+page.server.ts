import { getDocument } from "$lib/content/manifest.server";

export function load() {
  return { document: getDocument("/") };
}
