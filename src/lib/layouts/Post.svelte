<script lang="ts">
  import { blueskyPostUri, documentUri } from "#lib/atproto.js";
  import BlueskyReplies from "#lib/components/BlueskyReplies.svelte";
  import Longform from "#lib/components/Longform.svelte";
  import SocialMeta from "#lib/components/SocialMeta.svelte";
  import Tag from "#lib/components/Tag.svelte";
  import { formatDate, isoDate } from "#lib/utils.js";
  import type { Snippet } from "svelte";

  interface Props {
    category: string;
    slug: string;
    title: string;
    subtitle: string;
    date: string | Date;
    tags?: string[];
    published?: boolean;
    mainImage?: string;
    mainImageAlt?: string;
    blueskyPost?: string;
    children?: Snippet;
  }

  let {
    category,
    slug,
    title,
    subtitle,
    date,
    tags = [],
    published = false,
    mainImage,
    mainImageAlt,
    blueskyPost,
    children
  }: Props = $props();
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={subtitle} />
  {#if __ATPROTO_DID__ && published}
    <link rel="site.standard.document" href={documentUri({ slug, date })} />
  {/if}
</svelte:head>

<SocialMeta
  {title}
  description={subtitle}
  type="article"
  image={mainImage}
  imageAlt={mainImageAlt}
/>

<Longform
  {title}
  {subtitle}
  back={{ url: "blog", text: "All articles" }}
  eyebrow="{category} · {formatDate(date)}"
>
  {#snippet meta()}
    <div>
      <dt class="eyebrow">Published</dt>
      <dd class="text-ink mt-2"><time datetime={isoDate(date)}>{formatDate(date)}</time></dd>
    </div>
    <div>
      <dt class="eyebrow">Category</dt>
      <dd class="text-ink mt-2 capitalize">{category}</dd>
    </div>
    {#if tags.length > 0}
      <div>
        <dt class="eyebrow">Tags</dt>
        <dd class="mt-2 flex flex-col items-start gap-1.5">
          <!-- A draft's link would make the build write a tag page with no published posts -->
          {#each tags as tag (tag)}
            <Tag
              tagName={tag}
              url={published ? `blog/tags/${encodeURIComponent(tag)}` : undefined}
            />
          {/each}
        </dd>
      </div>
    {/if}
  {/snippet}

  <!-- The inlined constant, not ATPROTO_DID, lets a build without an account drop this code -->
  {#snippet appendix()}
    {#if __ATPROTO_DID__ && published && blueskyPost}
      <BlueskyReplies url={blueskyPost} uri={blueskyPostUri(blueskyPost)} />
    {/if}
  {/snippet}

  {@render children?.()}
</Longform>
