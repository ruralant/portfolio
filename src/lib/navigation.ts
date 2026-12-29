import type { LinkPath } from "#lib/types.js";

export interface NavLink {
  text: string;
  url: LinkPath;
}

export const navigation: NavLink[] = [
  { text: "Blog", url: "blog" },
  { text: "Career", url: "career" },
  { text: "About", url: "about" },
  { text: "Now", url: "now" },
  { text: "Colophon", url: "colophon" }
];
