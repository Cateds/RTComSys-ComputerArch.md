import { getDocument } from "#lib/content/manifest.server.js";

export function load() {
  return { document: getDocument("/") };
}
