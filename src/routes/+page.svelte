<script lang="ts">
  import SocialMeta from "#lib/components/SocialMeta.svelte";
  import Hero from "./Hero.svelte";
  import Contacts from "./Contacts.svelte";
  import Articles from "./Articles.svelte";
  import NowSummary from "./NowSummary.svelte";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const description =
    "Antonio Rossi personal website. Blogging about open source, software development and simple rural living";
</script>

<svelte:head>
  <title>Antonio Rossi Website</title>
  <meta name="description" content={description} />
</svelte:head>

<SocialMeta title="Antonio Rossi Website" {description} />

<Hero />
{#if data.posts}
  <Articles posts={data.posts} />
{/if}
{#if data.now}
  <NowSummary now={data.now} />
{/if}
<Contacts />
