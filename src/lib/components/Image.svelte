<script lang="ts">
  interface Props {
    src: any;
    alt: string;
    class?: string;
    feedImage?: boolean;
    fetchpriority?: "auto" | "high" | "low";
    loading?: "eager" | "lazy";
    sizes?: string;
  }

  let {
    src,
    alt,
    class: cls = "rounded",
    feedImage = false,
    fetchpriority,
    loading,
    // The article column (Longform): 42rem wide from `lg`, beside a 12rem column from `md3`
    sizes = "(min-width: 1000px) 672px, (min-width: 800px) calc(100vw - 272px), (min-width: 600px) calc(100vw - 64px), calc(100vw - 40px)"
  }: Props = $props();
</script>

<!--
  The pulsing box is a layer behind the image, not the image's own background, so it animates only
  opacity and the picture covers it once loaded. A <span>, so it stays valid inside a paragraph.
-->
<span
  class="before:animate-placeholder before:bg-surface relative block before:absolute before:inset-0 before:rounded motion-reduce:before:animate-none"
>
  <enhanced:img
    {src}
    {alt}
    class={`${feedImage ? "webfeedsFeaturedVisual " : ""}relative ${cls}`}
    {fetchpriority}
    {loading}
    {sizes}
    decoding="async"
  />
</span>
