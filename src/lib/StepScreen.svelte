<script lang="ts">
  import { tick } from 'svelte';
  import type { Letter, PairTiming, Step } from './participant';

  let { step, total, pending, error, selected = $bindable(), oncontinue, onleave }: {
    step: Step | null; total: number; pending: boolean; error: string;
    selected: Letter | undefined; oncontinue: (pas: number, letter: Letter, timing?: PairTiming) => void | Promise<void>;
    onleave: () => void
  } = $props();
  let heading = $state<HTMLHeadingElement>();

  let phase = $state<'start' | 'a' | 'b' | 'compare'>('start');
  let startedAt = $state<number>();
  let textAMs = 0;
  let textBMs = 0;
  let hidden = false;
  let timing = $state<PairTiming>();

  function visibilityChanged() {
    if (phase !== 'start' && !timing && document.hidden) hidden = true;
  }

  async function advance() {
    if (phase !== 'start' && startedAt === undefined) return;
    if (phase === 'compare') return;
    const now = performance.now();
    if (phase === 'a') textAMs = Math.round(now - startedAt!);
    if (phase === 'b') textBMs = Math.round(now - startedAt!);
    startedAt = undefined;
    phase = phase === 'start' ? 'a' : phase === 'a' ? 'b' : 'compare';
    await tick();
    // Measure after the new fragment has been inserted in the visible UI.
    startedAt = performance.now();
    visibilityChanged();
    (phase === 'compare' ? heading : pair?.querySelector<HTMLElement>('article:not(.masked)'))?.focus();
  }

  const labels = ['A', 'B'] as const;
  let pair = $state<HTMLDivElement>();

  function submit() {
    if (!step || !selected || pending) return;
    if (step.tip === 'pereche') {
      if (startedAt === undefined) return;
      timing ??= {
        text_a_ms: textAMs, text_b_ms: textBMs,
        decision_ms: Math.round(performance.now() - startedAt), tab_hidden: hidden
      };
    }
    void oncontinue(step.pas, selected, timing);
  }


  $effect(() => {
    const pas = step?.pas;
    void tick().then(() => { if (step?.pas === pas) heading?.focus(); });
  });
</script>

{#snippet fragment(label: 'A' | 'B', text: string, attribution: Extract<Step, { tip: 'pereche' }>['attributionA'])}
  <strong>Text {label}</strong>
  <span>„{text}”</span>
  {#if attribution}
    <span class="attribution">{attribution.author}, <cite>{attribution.title}</cite>{attribution.year ? ' (' + attribution.year + ')' : ''}</span>
  {/if}
{/snippet}

<svelte:document onvisibilitychange={visibilityChanged} />

<main>
  {#if step}
    {@const pas = step.pas}
    <p class="progress" aria-label="Progres">{pas} / {total}</p>
    {#key pas}
      {#if step.tip === 'pereche'}
        <h1 class="question" tabindex="-1" bind:this={heading}>Care text este mai ușor de citit și de înțeles?</h1>
        <div class="pair" role="group" aria-label="Fragmente" bind:this={pair}>
          {#each labels as label}
            {@const text = label === 'A' ? step.fragmentA : step.fragmentB}
            {@const source = label === 'A' ? step.attributionA : step.attributionB}
            {@const masked = phase !== label.toLowerCase()}
            {#if phase === 'compare'}
              <button type="button" aria-pressed={selected === label} disabled={pending || !!timing}
                onclick={() => { selected = label; }}>
                {@render fragment(label, text, source)}
              </button>
            {:else}
              <article class="reading" class:masked={masked} tabindex="-1" aria-hidden={masked} inert={masked}>
                {#if masked}
                  <strong>Text {label}</strong>
                {:else}
                  {@render fragment(label, text, source)}
                {/if}
              </article>
            {/if}
          {/each}
        </div>
      {:else}
        <h1 class="question" tabindex="-1" bind:this={heading}>{step.question}</h1>
        <div class="options" role="group" aria-label="Variante">
          {#each step.options as option (option.letter)}
            <button type="button" aria-pressed={selected === option.letter} disabled={pending}
              onclick={() => { selected = option.letter; }}>
              <strong>{option.letter}</strong>
              <span>{option.text}</span>
            </button>
          {/each}
        </div>
      {/if}
    {/key}
    {#if error}<p class="error" role="alert">{error}</p>{/if}

  {:else}
    <h1 tabindex="-1" bind:this={heading}>Ai terminat sesiunea</h1>
  {/if}
  <div class="session-actions">
    {#if step?.tip === 'pereche' && phase !== 'compare'}
      <button type="button" class="continue" disabled={phase !== 'start' && startedAt === undefined} onclick={advance}>
        {phase === 'start' ? 'Citește primul text' : phase === 'a' ? 'Citește al doilea text' : 'Alege textul mai ușor'}
      </button>
    {:else if step}
      <button type="button" class="continue" disabled={!selected || pending || (step.tip === 'pereche' && startedAt === undefined)}
        onclick={submit}>
        {pending ? 'Se salvează…' : 'Continuă'}
      </button>
    {/if}
    <button type="button" class="leave" onclick={onleave}>Ieși din sesiune</button>
  </div>
</main>


<style>
  :global(body) {
    margin: 0;
    background: #eef2f7;
    color: #17283e;
    font-family: Calibri, sans-serif;
  }

  main {
    --actions-height: 4.75rem;
    max-width: 100rem;
    margin: 0 auto;
    padding: clamp(2.75rem, 7vh, 4.5rem) clamp(1rem, 2vw, 2rem) calc(var(--actions-height) + env(safe-area-inset-bottom) + 1rem);
  }
  .progress { color: #4b5d76; font-size: 1.125rem; line-height: 1.2; font-variant-numeric: tabular-nums; margin: 0 0 .35rem; }
  h1 { font-size: 1.5rem; line-height: 1.25; margin: 0 0 .75rem; }
  .question { margin-inline-start: 1rem; }
  .pair, .options { display: grid; gap: .65rem; }
  .pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  button {
    display: block;
    text-align: left;
    color: inherit;
    background: #ffffff;
    border: 1px solid #a4b3c7;
    border-radius: .75rem;
    padding: .75rem 1rem;
    cursor: pointer;
    font: inherit;
    font-size: 1.5rem;
    line-height: 1.35;
  }
  button:disabled { cursor: default; }
  .session-actions {
    position: fixed;
    z-index: 2;
    inset-inline: 0;
    bottom: 0;
    box-sizing: border-box;
    height: calc(var(--actions-height) + env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: .5rem;
    padding: .5rem max(clamp(1rem, 2vw, 2rem), calc((100% - 100rem) / 2))
      calc(.5rem + env(safe-area-inset-bottom));
    background: #eef2f7;
    border-top: 1px solid #a4b3c7;
  }
  .session-actions .continue { justify-self: start; }
  .leave { grid-column: 2; justify-self: end; font-size: 1.2rem; }
  .continue { background: #dce8f8; color: #000; font-size: 1.2rem; }
  .continue:disabled { background: #e6ebf2; }
  .continue:not(:disabled):hover { background: #fff0cc; }
  button:not(:disabled):hover, button[aria-pressed="true"] { background: #fff0cc; border-color: #93601c; }
  button:focus-visible { outline: 3px solid #235695; outline-offset: 3px; }
  span { white-space: pre-wrap; overflow-wrap: anywhere; }
  .pair button, .reading { display: flex; flex-direction: column; gap: .4rem; }
  .reading { box-sizing: border-box; min-width: 0; min-height: 18rem; align-self: start; background: #fff; border: 1px solid #a4b3c7;
    border-radius: .75rem; padding: .75rem 1rem; font-size: 1.5rem; line-height: 1.35; }
  .reading.masked { height: 18rem; background: #e5ecf5; }
  .attribution { align-self: stretch; text-align: right; font-size: 1rem; }
  .options button { display: grid; grid-template-columns: 1.5em minmax(0, 1fr); align-items: center; gap: .75rem; }
  .options strong { font-size: 1.5rem; text-align: center; }
  strong { color: #294974; font-size: 1.375rem; }
  .error { color: #982c21; }

  @media (max-width: 44rem) { .pair { grid-template-columns: 1fr; } }
  @media (max-width: 28rem) {
    main { --actions-height: 5.75rem; }
    .session-actions button { min-height: 3.75rem; padding: .5rem .65rem; line-height: 1.2; }
  }
</style>

