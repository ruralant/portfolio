import Prism from "prismjs";
import loadLanguages from "prismjs/components/index.js";

// Prism rather than mdsvex's default twinkleplop, so code blocks keep the `language-*` and token
// classes that the theme-token styles in tailwind.css target.
/** @type {import("mdsvex").Highlighter} */
function highlight(code, { lang, inline }) {
  if (inline) return null;
  const language = lang.toLowerCase() || "plaintext";
  if (!Prism.languages[language]) loadLanguages([language]);
  const grammar = Prism.languages[language] ?? Prism.languages.plaintext;
  const html = Prism.highlight(code, grammar, language);
  return `<pre class="language-${language}"><code class="language-${language}">${html}</code></pre>`;
}

/** @satisfies {import("mdsvex").MdsvexOptions} */
const config = {
  extensions: [".svelte.md", ".md", ".svx"],
  smart_punctuation: true,
  templates: {
    development: "#lib/layouts/Post.svelte",
    now: "#lib/layouts/Now.svelte",
    colophon: "#lib/layouts/Colophon.svelte"
  },
  highlight,
  // Markdown image urls stay as written, as they did in 0.x, instead of being imported
  import_images: false
};

export default config;
