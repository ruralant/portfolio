<script lang="ts">
  import { formatDate, isoDate } from "#lib/utils.js";
  import type { Reply } from "#lib/bluesky.js";

  interface Props {
    /** The Bluesky post's web address */
    url: string;
    /** The same post's AT URI */
    uri: string;
  }

  let { url, uri }: Props = $props();

  let replies = $state.raw<Reply[]>();
  let status = $state<"idle" | "loading" | "failed">("idle");
  let heading: HTMLHeadingElement;

  const showReplies = async () => {
    status = "loading";
    try {
      const { fetchReplies } = await import("#lib/bluesky.js");
      replies = await fetchReplies(uri);
      // The button that had focus is gone
      heading.focus();
    } catch {
      status = "failed";
    }
  };
</script>

{#snippet thread(items: Reply[], depth: number)}
  <ol class={depth > 0 && depth < 4 ? "md2:ml-8 ml-4" : undefined}>
    {#each items as reply (reply.uri)}
      <li>
        <div class="border-line border-t py-5">
          <p class="text-ink font-medium wrap-anywhere">
            {reply.name}
            <a
              class="text-muted hover:text-accent ml-2 text-sm font-normal whitespace-nowrap tabular-nums no-underline transition-colors"
              href={reply.url}
              target="_blank"
              rel="external noopener noreferrer"
            >
              <time datetime={isoDate(reply.date)}>{formatDate(reply.date)}</time><span
                class="sr-only"
              >
                (opens on Bluesky in a new tab)
              </span>
            </a>
          </p>
          <p class="text-ink-soft mt-1.5 leading-relaxed wrap-anywhere whitespace-pre-line">
            {reply.text || "This reply has no text. Open it on Bluesky to see it."}
          </p>
        </div>
        {#if reply.replies.length > 0}
          {@render thread(reply.replies, depth + 1)}
        {/if}
      </li>
    {/each}
  </ol>
{/snippet}

<section aria-labelledby="bluesky-replies" class="border-line mt-16 border-t pt-8">
  <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
    <h2
      id="bluesky-replies"
      bind:this={heading}
      tabindex="-1"
      class="text-ink font-serif text-[2rem] leading-none outline-none"
    >
      Replies on Bluesky
    </h2>
    <a
      class="link text-ink text-[0.9375rem]"
      href={url}
      target="_blank"
      rel="external noopener noreferrer"
    >
      Reply on Bluesky<span aria-hidden="true" class="text-accent">&nbsp;↗</span><span
        class="sr-only"
      >
        (opens in a new tab)
      </span>
    </a>
  </div>

  {#if replies?.length}
    <div class="mt-6">{@render thread(replies, 0)}</div>
  {:else if replies}
    <p class="text-ink-soft mt-5 leading-relaxed">No replies to show yet.</p>
  {:else}
    <p class="text-ink-soft mt-5 leading-relaxed" role="status">
      {status === "failed"
        ? "Bluesky didn’t send the replies. Try again, or read them on Bluesky."
        : "Showing them fetches the thread from Bluesky, only when you ask."}
    </p>
    <button class="btn mt-5" type="button" disabled={status === "loading"} onclick={showReplies}>
      {status === "loading" ? "Loading…" : "Show replies"}
    </button>
  {/if}
</section>
