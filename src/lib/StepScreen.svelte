<script lang="ts">
  // The second text can be opened only after the first one has been on screen this long.
  const READ_DELAY_MS = 5000;
  // After every screen change, clicks are ignored for this long (double-click guard).
  const SCREEN_GUARD_MS = 800;

  import { tick } from 'svelte';
  import type { Letter, PairTiming, Step } from './participant';

  let { step, total, pending, error, selected = $bindable(), intro = false, oncontinue, onleave, onstart }: {
    step: Step | null; total: number; pending: boolean; error: string;
    selected: Letter | undefined; intro?: boolean;
    oncontinue: (pas: number, letter: Letter, timing?: PairTiming) => void | Promise<void>;
    onleave: () => void; onstart?: () => void
  } = $props();
  let heading = $state<HTMLHeadingElement>();

  let phase = $state<'start' | 'a' | 'b' | 'compare'>('start');
  let startedAt = $state<number>();
  let textAMs = 0;
  let textBMs = 0;
  let hidden = false;
  let timing = $state<PairTiming>();

  // "In progress" flag: a handler that is already running ignores repeated presses.
  let busy = false;
  // True for SCREEN_GUARD_MS after each screen change; buttons ignore clicks meanwhile.
  let guarded = $state(true);
  let guardTimer: ReturnType<typeof setTimeout> | undefined;
  function screenChanged() {
    guarded = true;
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => { guarded = false; }, SCREEN_GUARD_MS);
  }

  // Countdown shown while the "second text" button waits for READ_DELAY_MS.
  let clock = $state(0);
  $effect(() => {
    if (phase !== 'a' || startedAt === undefined) return;
    clock = performance.now();
    const timer = setInterval(() => { clock = performance.now(); }, 200);
    return () => clearInterval(timer);
  });
  const waitLeft = $derived(phase === 'a' && startedAt !== undefined
    ? Math.max(0, Math.ceil((startedAt + READ_DELAY_MS - clock) / 1000)) : 0);

  function visibilityChanged() {
    if (phase !== 'start' && !timing && document.hidden) hidden = true;
  }

  async function advance() {
    if (busy || guarded) return;
    if (phase !== 'start' && startedAt === undefined) return;
    if (phase === 'compare') return;
    const now = performance.now();
    if (phase === 'a' && now - startedAt! < READ_DELAY_MS) return;
    busy = true;
    try {
      if (phase === 'a') textAMs = Math.round(now - startedAt!);
      if (phase === 'b') textBMs = Math.round(now - startedAt!);
      startedAt = undefined;
      phase = phase === 'start' ? 'a' : phase === 'a' ? 'b' : 'compare';
      screenChanged();
      await tick();
      // Measure after the new fragment has been inserted in the visible UI.
      startedAt = performance.now();
      visibilityChanged();
      (phase === 'compare' ? heading : pair?.querySelector<HTMLElement>('article:not(.masked)'))?.focus();
    } finally {
      busy = false;
    }
  }

  const labels = ['A', 'B'] as const;
  let pair = $state<HTMLDivElement>();

  function choose(letter: Letter) {
    if (guarded || pending) return;
    selected = letter;
  }

  async function submit() {
    if (busy || guarded) return;
    if (!step || !selected || pending) return;
    if (step.tip === 'pereche') {
      if (startedAt === undefined) return;
      timing ??= {
        text_a_ms: textAMs, text_b_ms: textBMs,
        decision_ms: Math.round(performance.now() - startedAt), tab_hidden: hidden
      };
    }
    busy = true;
    try {
      await oncontinue(step.pas, selected, timing);
    } finally {
      busy = false;
    }
  }

  function start() {
    if (busy || guarded) return;
    busy = true;
    onstart?.();
    busy = false;
  }

  function leave() {
    if (busy || guarded) return;
    busy = true;
    onleave();
  }

  $effect(() => {
    const pas = step?.pas;
    const showingIntro = intro;
    screenChanged();
    void tick().then(() => { if (step?.pas === pas && intro === showingIntro) heading?.focus(); });
    return () => clearTimeout(guardTimer);
  });
</script>

{#snippet fragment(label: 'A' | 'B', text: string)}
  <strong>Text {label}</strong>
  <span>„{text}”</span>
{/snippet}

<svelte:document onvisibilitychange={visibilityChanged} />

<main>
  {#if step && intro}
    <h1 tabindex="-1" bind:this={heading}>Începe experimentul</h1>
    <p class="intro">Antrenamentul s-a încheiat. Urmează perechile experimentului, cu același mod de lucru.</p>
  {:else if step}
    {@const pas = step.pas}
    {#if step.trial}
      <p class="trial-banner" aria-label="Antrenament">Antrenament {step.trial.k}/{step.trial.total}</p>
    {:else}
      <p class="progress" aria-label="Progres">{pas} / {total}</p>
    {/if}
    {#key pas}
      {#if step.tip === 'pereche'}
        <h1 class="question" tabindex="-1" bind:this={heading}>Care text este mai ușor de citit și de înțeles?</h1>
        <div class="pair" role="group" aria-label="Fragmente" bind:this={pair}>
          {#each labels as label}
            {@const text = label === 'A' ? step.fragmentA : step.fragmentB}
            {@const masked = phase !== label.toLowerCase()}
            {#if phase === 'compare'}
              <button type="button" aria-pressed={selected === label} disabled={pending || !!timing || guarded}
                class:guarded onclick={() => choose(label)}>
                {@render fragment(label, text)}
              </button>
            {:else}
              <article class="reading" class:masked={masked} tabindex="-1" aria-hidden={masked} inert={masked}>
                {#if masked}
                  <strong>Text {label}</strong>
                {:else}
                  {@render fragment(label, text)}
                {/if}
              </article>
            {/if}
          {/each}
        </div>
      {:else}
        <h1 class="question" tabindex="-1" bind:this={heading}>{step.question}</h1>
        <div class="options" role="group" aria-label="Variante">
          {#each step.options as option (option.letter)}
            <button type="button" aria-pressed={selected === option.letter} disabled={pending || guarded}
              class:guarded onclick={() => choose(option.letter)}>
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
    {#if step && intro}
      <button type="button" class="continue" class:guarded disabled={guarded} onclick={start}>Începe experimentul</button>
    {:else if step?.tip === 'pereche' && phase !== 'compare'}
      <button type="button" class="continue" class:guarded
        disabled={guarded || (phase !== 'start' && startedAt === undefined) || waitLeft > 0} onclick={advance}>
        {phase === 'start' ? 'Citește primul text' : phase === 'a' ? 'Citește al doilea text' : 'Alege textul mai ușor'}
        {#if waitLeft > 0}<span class="countdown" aria-hidden="true">{waitLeft} s</span>{/if}
      </button>
    {:else if step}
      <button type="button" class="continue" class:guarded
        disabled={guarded || !selected || pending || (step.tip === 'pereche' && startedAt === undefined)}
        onclick={submit}>
        {pending ? 'Se salvează…' : 'Continuă'}
      </button>
    {/if}
    <button type="button" class="leave" class:guarded disabled={guarded} onclick={leave}>Ieși din sesiune</button>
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
  .continue:disabled:not(.guarded) { background: #e6ebf2; }
  .trial-banner { display: inline-block; margin: 0 0 .35rem; padding: .2rem .7rem; border-radius: 999px; background: #fff0cc;
    border: 1px solid #93601c; color: #5c3a0c; font-size: 1.125rem; line-height: 1.2; }
  .countdown { margin-inline-start: .5rem; font-size: .95rem; color: #4b5d76; font-variant-numeric: tabular-nums; }
  .intro { font-size: 1.3rem; line-height: 1.4; margin: 0 0 1rem; }
  .continue:not(:disabled):hover { background: #fff0cc; }
  button:not(:disabled):hover, button[aria-pressed="true"] { background: #fff0cc; border-color: #93601c; }
  button:focus-visible { outline: 3px solid #235695; outline-offset: 3px; }
  span { white-space: pre-wrap; overflow-wrap: anywhere; }
  .pair button, .reading { display: flex; flex-direction: column; gap: .4rem; }
  .reading { box-sizing: border-box; min-width: 0; min-height: 18rem; align-self: start; background: #fff; border: 1px solid #a4b3c7;
    border-radius: .75rem; padding: .75rem 1rem; font-size: 1.5rem; line-height: 1.35; }
  .reading.masked { height: 18rem; background: #e5ecf5; }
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

