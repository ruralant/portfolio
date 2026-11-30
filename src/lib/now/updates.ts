import type { NowMetadata, NowSummary, NowUpdate, TextPart } from "#lib/types.js";

/** Every now page entry, newest first. The first one is what /now shows. */
export async function getNowUpdates(): Promise<NowUpdate[]> {
  const modules = import.meta.glob<NowMetadata>("../../now/*.md", {
    eager: true,
    import: "metadata"
  });

  return Object.entries(modules)
    .map(([path, metadata]) => ({ ...metadata, slug: path.slice(path.lastIndexOf("/") + 1, -3) }))
    .sort((update, next) => Date.parse(next.date) - Date.parse(update.date));
}

// Links keep their text and strong (*x*, or **x** from the CMS) loses its markers; _x_ is emphasis
const toTextParts = (line: string): TextPart[] =>
  line
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*{1,2}([^*]+)\*{1,2}/g, "$1")
    .split(/(_[^_]+_)/)
    .filter(Boolean)
    .map((part) =>
      /^_.+_$/.test(part)
        ? { text: part.slice(1, -1), emphasis: true }
        : { text: part, emphasis: false }
    );

/** The newest update's bullets, grouped under their `##` headings, for the home page */
export async function getNowSummary(): Promise<NowSummary | undefined> {
  const [latest] = await getNowUpdates();
  if (!latest) return undefined;

  const sources = import.meta.glob<string>("../../now/*.md", { query: "?raw", import: "default" });
  const source = await sources[`../../now/${latest.slug}.md`]();
  const body = source.replace(/^---\n[\s\S]*?\n---\n/, "");

  const sections: NowSummary["sections"] = [];
  let section: NowSummary["sections"][number] | undefined;
  for (const line of body.split("\n")) {
    const title = line.match(/^##\s+(.+)/);
    const bullet = line.match(/^[-*]\s+(.+)/);
    if (title) {
      section = { heading: title[1].trim(), points: [] };
      sections.push(section);
    } else if (/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) section = undefined;
    else if (bullet && section) section.points.push(toTextParts(bullet[1].trim()));
  }

  return { date: latest.date, sections: sections.filter((section) => section.points.length > 0) };
}
