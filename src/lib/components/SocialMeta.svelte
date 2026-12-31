<script lang="ts">
  import { page } from "$app/state";
  import { absoluteUrl } from "#lib/utils.js";

  interface Props {
    title: string;
    description: string;
    type?: "website" | "article";
    /** A post's own image, 1200×630 like the card every other page shares */
    image?: string;
    imageAlt?: string;
  }

  let { title, description, type = "website", image, imageAlt }: Props = $props();
</script>

<svelte:head>
  <meta property="og:site_name" content="Antonio Rossi Website" />
  <meta property="og:type" content={type} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={absoluteUrl(page.url.pathname)} />
  {#if image}
    <meta property="og:image" content={absoluteUrl(image)} />
    {#if imageAlt}
      <meta property="og:image:alt" content={imageAlt} />
    {/if}
  {:else}
    <meta property="og:image" content={absoluteUrl("/og-image.png")} />
    <meta
      property="og:image:alt"
      content="The monogram AR beside the name Antonio Rossi and the line: software engineer writing about green software and climate adaptation"
    />
  {/if}
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>
