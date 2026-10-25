import { error } from "@sveltejs/kit";
import {
  getDocument,
  getDocumentSource,
  getNavigation,
  getPrerenderEntries,
} from "#lib/content/manifest.server.js";
import { getSkillForDocument } from "#lib/skills/manifest.server.js";

export const entries = getPrerenderEntries;

export function load({ params }) {
  const route = `/${params.slug}/`;
  const document = getDocument(route);
  const source = getDocumentSource(route);
  if (!document || !source) error(404, "Document not found");
  return {
    document,
    source,
    navigation: getNavigation(route),
    skill: getSkillForDocument(document),
  };
}
