<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import PageHeader from "#lib/components/PageHeader.svelte";

  const notFound = $derived(page.status === 404);
  const [first, middle, last] = $derived([...String(page.status)]);
</script>

<svelte:head>
  <title>{notFound ? "Page not found" : "Something went wrong"} · Antonio Rossi</title>
</svelte:head>

<div
  class="md3:grid-cols-[minmax(0,1fr)_15rem] md3:gap-16 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]"
>
  <div class="md3:order-last">
    <div
      aria-hidden="true"
      class="md3:w-full bg-surface border-line text-ink @container flex aspect-square w-48 items-center justify-center rounded border font-serif"
    >
      <span class="text-[42cqw] leading-none tracking-[-0.03em]">
        {first}<em class="text-accent">{middle}</em>{last}
      </span>
    </div>
  </div>

  <div>
    {#if notFound}
      <PageHeader eyebrow="Error 404">
        {#snippet title()}
          This page <em class="text-accent">isn’t here</em>
        {/snippet}
        The link may be old or mistyped. Everything I’ve written is on the blog, sorted by year and by
        tag.
      </PageHeader>
    {:else}
      <PageHeader eyebrow="Error {page.status}">
        {#snippet title()}
          Something <em class="text-accent">went wrong</em>
        {/snippet}
        This page didn’t load. Try again in a moment, or head back home.
      </PageHeader>
    {/if}

    <div class="flex flex-wrap items-center gap-x-7 gap-y-4">
      <a class="btn group" href={resolve("blog")}>
        Read the blog
        <span aria-hidden="true" class="transition-transform group-hover:translate-x-0.5">→</span>
      </a>
      <a class="link text-ink text-[0.9375rem]" href={resolve("/")}>Go home</a>
    </div>
    {#if notFound}
      <p class="text-muted mt-8 text-sm">
        If a link on this site sent you here,
        <a class="link text-ink" href={resolve("contact")}>tell me</a> and I’ll fix it.
      </p>
    {/if}
  </div>
</div>
