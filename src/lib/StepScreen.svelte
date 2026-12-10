<script lang="ts">
  // Minimum reading time before the next action unlocks: second text, pair answer, quiz confirmation ("Continuă").
  const READ_DELAY_MS = 5000;
  // After every screen change, clicks are ignored for this long (double-click guard).
  const SCREEN_GUARD_MS = 800;

  import { tick } from 'svelte';
  import type { Letter, Step, StepTiming } from './participant';

  let { step, trialTotal, realTotal, pending, error, selected = $bindable(), screen = null, oncontinue, onleave, onstart }: {
    step: Step | null; trialTotal: number; realTotal: number; pending: boolean; error: string;
    selected: Letter | undefined; screen?: 'instructions' | 'transition' | null;
    oncontinue: (pas: number, letter: Letter, timing?: StepTiming) => void | Promise<void>;
    onleave: () => void; onstart?: () => void
  } = $props();
  let heading = $state<HTMLHeadingElement>();

  let phase = $state<'start' | 'a' | 'b' | 'compare'>('start');
  let startedAt = $state<number>();
  let textAMs = 0;
  let textBMs = 0;
  let hidden = false;
  // Total time the tab was hidden during the step, until the first click on "Continuă".
  let hiddenMs = 0;
  let hiddenSince: number | undefined;
  // Fixed at the first click on "Continuă"; a retry after a failed save sends the same values.
  let timing = $state<StepTiming>();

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

  // When the current text or question became visible; the next action waits READ_DELAY_MS from here.
  let shownAt = $state<number>();
  const delayed = $derived(!screen && !!step &&
    (step.tip === 'grila' || phase === 'a' || phase === 'b'));
  let clock = $state(0);
  $effect(() => {
    if (!delayed || shownAt === undefined) return;
    clock = performance.now();
    const timer = setInterval(() => { clock = performance.now(); }, 200);
    return () => clearInterval(timer);
  });
  const waitLeft = $derived(!delayed ? 0 : shownAt === undefined ? Math.ceil(READ_DELAY_MS / 1000)
    : Math.max(0, Math.ceil((shownAt + READ_DELAY_MS - clock) / 1000)));
  const readDone = () => shownAt !== undefined && performance.now() - shownAt >= READ_DELAY_MS;

  // A pair is measured from "Citește primul text", a quiz from the moment the question is on screen.
  function measuring() {
    if (timing || !step || screen) return false;
    return step.tip === 'grila' ? shownAt !== undefined : phase !== 'start';
  }

  function visibilityChanged() {
    const now = performance.now();
    if (document.hidden) {
      if (!measuring()) return;
      hidden = true;
      hiddenSince ??= now;
    } else if (hiddenSince !== undefined) {
      hiddenMs += now - hiddenSince;
      hiddenSince = undefined;
    }
  }

  async function advance() {
    if (busy || guarded) return;
    if (phase !== 'start' && startedAt === undefined) return;
    if (phase === 'compare') return;
    if ((phase === 'a' || phase === 'b') && !readDone()) return;
    const now = performance.now();
    busy = true;
    try {
      if (phase === 'a') textAMs = Math.round(now - startedAt!);
      if (phase === 'b') textBMs = Math.round(now - startedAt!);
      startedAt = undefined;
      shownAt = undefined;
      phase = phase === 'start' ? 'a' : phase === 'a' ? 'b' : 'compare';
      screenChanged();
      await tick();
      // Measure after the new fragment has been inserted in the visible UI.
      startedAt = performance.now();
      if (phase === 'a' || phase === 'b') shownAt = startedAt;
      visibilityChanged();
      (phase === 'compare' ? heading : pair?.querySelector<HTMLElement>('article:not(.masked)'))?.focus();
    } finally {
      busy = false;
    }
  }

  const labels = ['A', 'B'] as const;
  let pair = $state<HTMLDivElement>();

  // Quiz options can be chosen and changed right away; only "Continuă" waits READ_DELAY_MS.
  function choose(letter: Letter) {
    if (guarded || pending) return;
    selected = letter;
  }

  async function submit() {
    if (busy || guarded) return;
    if (!step || !selected || pending) return;
    const now = performance.now();
    const hiddenTotal = () => Math.round(hiddenMs + (hiddenSince !== undefined ? now - hiddenSince : 0));
    if (step.tip === 'pereche') {
      if (startedAt === undefined) return;
      timing ??= {
        text_a_ms: textAMs, text_b_ms: textBMs,
        decision_ms: Math.round(now - startedAt), tab_hidden: hidden, hidden_ms: hiddenTotal()
      };
    } else {
      if (shownAt === undefined || !readDone()) return;
      timing ??= { grila_ms: Math.round(now - shownAt), tab_hidden: hidden, hidden_ms: hiddenTotal() };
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
    const current = screen;
    screenChanged();
    void tick().then(() => {
      if (step?.pas !== pas || screen !== current) return;
      heading?.focus();
      // A quiz starts its reading time once it is on screen (after any instructions or transition page).
      if (!current && step?.tip === 'grila') {
        shownAt = performance.now();
        visibilityChanged();
      }
    });
    return () => clearTimeout(guardTimer);
  });
</script>

{#snippet fragment(label: 'A' | 'B', text: string)}
  <strong>Text {label}</strong>
  <span>„{text}”</span>
{/snippet}

{#snippet countdown()}
  {#if waitLeft > 0}<span class="countdown" aria-hidden="true">{waitLeft} s</span>{/if}
{/snippet}

<svelte:document onvisibilitychange={visibilityChanged} />

<main>
  {#if step && screen === 'instructions'}
    <article class="page">
      <h1 tabindex="-1" bind:this={heading}>Cum funcționează</h1>
      <p>În acest studiu vei vedea perechi de fragmente din opere studiate în programa de liceu la limba și literatura română.</p>
      <p>Pentru fiecare pereche:</p>
      <ol>
        <li>Apasă „Citește primul text”.</li>
        <li>Citește cu atenție primul fragment, apoi apasă „Citește al doilea text”.</li>
        <li>Citește al doilea fragment și apasă butonul „Alege textul mai ușor”.</li>
        <li>Alege textul.</li>
      </ol>
      <p>Nu există răspunsuri corecte sau greșite.<br />Nu e nevoie să cunoști opera sau autorul.</p>
      <p>După unele perechi vei primi o întrebare cu patru variante despre unul dintre fragmentele citite. Alege varianta care se potrivește cel mai bine cu textul. Vei folosi același buton, din stânga jos.</p>
      <ul>
        <li>Nu te poți întoarce la pasul anterior.</li>
        <li>Te rugăm să rămâi pe această pagină până la final. Nu schimba tabul, nu deschide alte ferestre sau aplicații și nu căuta pe internet în timpul studiului.</li>
      </ul>
      <p>Vei începe cu {trialTotal} pași de antrenament, care nu se înregistrează.</p>
    </article>
  {:else if step && screen === 'transition'}
    <article class="page">
      <h1 tabindex="-1" bind:this={heading}>Ai terminat antrenamentul.</h1>
      <p>Poți începe experimentul.</p>
    </article>
  {:else if step}
    {@const pas = step.pas}
    {#if step.faza === 'trial'}
      <p class="trial-indicator">Antrenament: {pas} din {trialTotal}</p>
    {:else}
      <p class="progress">Pasul {pas - trialTotal} din {realTotal}</p>
    {/if}
    {#key pas}
      {#if step.tip === 'pereche'}
        <h1 class="question" tabindex="-1" bind:this={heading}>Care text ar fi mai ușor de înțeles pentru un elev tipic de liceu?</h1>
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
            <button type="button" aria-pressed={selected === option.letter} disabled={pending || guarded || !!timing}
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
    <article class="page">
      <h1 tabindex="-1" bind:this={heading}>Mulțumim!</h1>
      <p>Ai terminat studiul.</p>
    </article>
  {/if}
  <div class="session-actions">
    {#if step && screen}
      <button type="button" class="continue" class:guarded disabled={guarded} onclick={start}>
        {screen === 'instructions' ? 'Începe antrenamentul' : 'Începe'}
      </button>
    {:else if step?.tip === 'pereche' && phase !== 'compare'}
      <!-- The guard keeps the normal look only when nothing else disables the button. -->
      <button type="button" class="continue" class:guarded={guarded && waitLeft === 0 && !(phase !== 'start' && startedAt === undefined)}
        disabled={guarded || (phase !== 'start' && startedAt === undefined) || waitLeft > 0} onclick={advance}>
        {phase === 'start' ? 'Citește primul text' : phase === 'a' ? 'Citește al doilea text' : 'Alege textul mai ușor'}
        {@render countdown()}
      </button>
    {:else if step}
      <button type="button" class="continue" class:guarded={guarded && !!selected && !pending && waitLeft === 0}
        disabled={guarded || !selected || pending || (step.tip === 'pereche' && startedAt === undefined) || (step.tip === 'grila' && waitLeft > 0)}
        onclick={submit}>
        {pending ? 'Se salvează…' : 'Continuă'}
        {#if step.tip === 'grila'}{@render countdown()}{/if}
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
  /* Plain amber text, no frame: marks practice steps only. */
  .trial-indicator { color: #8a5a00; font-size: 1.125rem; line-height: 1.2; font-variant-numeric: tabular-nums; margin: 0 0 .35rem; }
  h1 { font-size: 1.5rem; line-height: 1.25; margin: 0 0 .75rem; }
  .question { margin-inline-start: 1rem; }
  .page { max-width: 46rem; font-size: 1.3rem; line-height: 1.45; }
  .page p, .page ol, .page ul { margin: 0 0 .9rem; }
  .page li { margin-bottom: .35rem; }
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
  .countdown { margin-inline-start: .5rem; font-size: .95rem; color: #4b5d76; font-variant-numeric: tabular-nums; }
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

  @media (max-width: 44rem) {
    .pair { grid-template-columns: 1fr; }
    /* On a phone the hidden text only needs its label, not a tall empty card. */
    .reading { min-height: 8rem; }
    .reading.masked { height: auto; min-height: 0; }
    button, .reading { font-size: 1.25rem; }
    .page { font-size: 1.15rem; }
    .question { margin-inline-start: 0; }
  }
  @media (max-width: 28rem) {
    main { --actions-height: 5.75rem; }
    .session-actions button { min-height: 3.75rem; padding: .5rem .65rem; line-height: 1.2; }
  }
</style>
