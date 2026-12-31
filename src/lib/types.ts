import type { Path } from "$app/types";

/** A page or feed to link to. With the endpoints in, there are too many paths for `resolve()` to type-check. */
export type LinkPath = Exclude<Path, `api/${string}` | `.well-known/${string}`>;

export interface PostMetadata {
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  tags: string[];
  published: boolean;
  date: string;
  template: string;
  /** File name of the cover in src/lib/assets/images/blog, used for link previews and the feed */
  mainImage?: string;
  /** The same text as the cover's `alt` in the post */
  mainImageAlt?: string;
  /** Web address of the Bluesky post announcing this one, whose replies are shown under it */
  blueskyPost?: string;
}

export interface NowMetadata {
  title: string;
  subtitle: string;
  date: string;
  template: string;
}

/** A now page entry; `slug` is its filename and its URL under /now */
export interface NowUpdate extends NowMetadata {
  slug: string;
}

/** A run of plain or emphasised text from a markdown line */
export interface TextPart {
  text: string;
  emphasis: boolean;
}

/** The newest now update's bullet points, grouped by heading */
export interface NowSummary {
  date: string;
  sections: { heading: string; points: TextPart[][] }[];
}

export interface PostSummary {
  meta: PostMetadata;
  path: string;
}

export interface TechStack {
  frontEnd: string[];
  backEnd: string[];
  tools: string[];
}

export interface Company {
  name: string;
  from: string;
  to: string;
  sector: string;
  role: string;
  techStack: TechStack;
  description: string[];
  url: string;
}

export interface ThemeState {
  mode: "light" | "dark";
}
