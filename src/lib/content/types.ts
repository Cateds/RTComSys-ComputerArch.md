export type Heading = {
  depth: number;
  text: string;
  id: string;
};

export type DocumentMeta = {
  source: string;
  route: string;
  title: string;
  description?: string;
  headings: Heading[];
  wordCount: number;
  readTime: number;
  lastUpdated?: string;
  frontmatter: Record<string, unknown>;
};

export type ResolvedSidebarItem = {
  text: string;
  link?: string;
  collapsed?: boolean;
  items?: ResolvedSidebarItem[];
};

export type PageNavigation = {
  previous?: Pick<DocumentMeta, "route" | "title">;
  next?: Pick<DocumentMeta, "route" | "title">;
};
