<script lang="ts">
  import { onMount } from 'svelte';
  import type { Letter, Questionnaire, Session } from '../lib/participant';
  import StepScreen from '../lib/StepScreen.svelte';
  import Chestionar from '../lib/Chestionar.svelte';

  const title = 'Studiu despre dificultatea textelor literare';
  // Same rule as the server.
  const emailPattern = /^[^\s@<>",;]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

  let session = $state<Session | null>(null);
  let pending = $state(false);
  let error = $state('');
  let name = $state('');
  let email = $state('');
  let consent = $state(false);
  let selected = $state<Letter>();
  // Pages shown once per visit before step 1 (instructions) and before the first real step (transition).
  let instructionsSeen = $state(false);
  let transitionSeen = $state(false);
  let token: string | undefined;
  let sessionVersion = 0;

  const nameValid = $derived(name.trim().length >= 2 && name.trim().length <= 120 && /\p{L}/u.test(name));
  const emailValid = $derived(email.trim().length <= 254 && emailPattern.test(email.trim()));
  const emailInvalid = $derived(email.trim() !== '' && !emailValid);

  const screen = $derived.by(() => {
    if (!session?.enrolled || !session.step) return null;
    if (session.step.pas === 1 && !instructionsSeen) return 'instructions' as const;
    if (session.step.faza === 'real' && session.step.pas === session.trialTotal + 1 && !transitionSeen) return 'transition' as const;
    return null;
  });

  function storageKey() {
    return 'readability:session:' + location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '');
  }

  function leaveSession() {
    localStorage.removeItem(storageKey());
    clearSession();
  }

  function clearSession() {
    sessionVersion++;
    token = undefined;
    pending = false;
    error = '';
    selected = undefined;
    instructionsSeen = false;
    transitionSeen = false;
    name = '';
    email = '';
    consent = false;
    session = { enrolled: false };
  }

  function browserToken() {
    const key = storageKey();
    const existing = localStorage.getItem(key);
    if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
    const value = Array.from(crypto.getRandomValues(new Uint8Array(32)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    // Save the proof before the first POST so a lost response can be retried.
    localStorage.setItem(key, value);
    return value;
  }

  async function call(action: string, payload: Record<string, string | number | boolean | null> = {}) {
    // "In progress" flag: repeated presses while a request runs are ignored.
    if (pending) return;
    const version = sessionVersion;
    pending = true;
    error = '';
    try {
      token ||= browserToken();
      const origin = import.meta.env.VITE_SUPABASE_URL;
      if (!origin) throw new Error('Adresa Supabase nu este configurată.');
      const response = await fetch(new URL('/functions/v1/readability', origin), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Readability-Proof': token },
        body: JSON.stringify({ action, ...payload }), cache: 'no-store', signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (version !== sessionVersion) return;
        if (failure?.code === 'expired') {
          session = { enrolled: false };
          selected = undefined;
        }
        throw new Error(failure?.message || 'Cererea nu a putut fi confirmată. Încearcă din nou.');
      }
      const next = await response.json() as Session;
      if (version !== sessionVersion) return;
      session = next;
      if (action === 'answer') selected = undefined;
      if (action === 'enroll') { name = ''; email = ''; consent = false; }
    } catch (cause) {
      if (version !== sessionVersion) return;
      error = cause instanceof Error && cause.name === 'Error'
        ? cause.message : 'Cererea nu a putut fi confirmată. Încearcă din nou.';
    } finally {
      if (version === sessionVersion) pending = false;
    }
  }

  function enroll(event: SubmitEvent) {
    event.preventDefault();
    if (!nameValid || !emailValid || !consent) return;
    void call('enroll', { name, email, consent: true });
  }

  onMount(() => {
    void call('progress');
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey() && event.newValue === null && event.oldValue === token) clearSession();
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  });
</script>

<svelte:head><title>{title}</title></svelte:head>

{#if session?.enrolled && !session.chestionar}
  <Chestionar {pending} {error} onsubmit={(answers: Questionnaire) => call('chestionar', answers)} onleave={leaveSession} />
{:else if session?.enrolled}
  {#key session.step?.pas}
    <StepScreen step={session.step} trialTotal={session.trialTotal} realTotal={session.realTotal} {pending} {error} bind:selected
      {screen} onstart={() => { if (screen === 'instructions') instructionsSeen = true; else transitionSeen = true; }}
      oncontinue={(pas, letter, timing) => call('answer', { pas, letter, ...timing })} onleave={leaveSession} />
  {/key}
{:else}
  <main>
    <div class="card">
    <h1>{title}</h1>
    {#if session}
      <p class="purpose">Scopul studiului este să identificăm gradul de dificultate al textelor din programa de liceu la limba și literatura română.</p>
      <hr />
      <form onsubmit={enroll} aria-busy={pending} novalidate>
        <label>Nume și prenume <input bind:value={name} autocomplete="name" required minlength="2" maxlength="120" /></label>
        <label>Adresă de e-mail
          <input bind:value={email} type="email" autocomplete="email" required maxlength="254" aria-invalid={emailInvalid} />
        </label>
        {#if emailInvalid}<p class="field-error">Adresa de e-mail nu are un format valid.</p>{/if}
        <label class="consent">
          <input type="checkbox" bind:checked={consent} required />
          <span>Sunt de acord cu colectarea datelor mele și cu publicarea datelor anonimizate rezultate din acest studiu.</span>
        </label>
        {#if error}<p role="alert">{error}</p>{/if}
        <button disabled={pending || !nameValid || !emailValid || !consent}>{pending ? 'Se salvează…' : 'Continuă'}</button>
      </form>
    {:else if error}
      <p role="alert">{error}</p>
      <button onclick={() => call('progress')}>Încearcă din nou</button>
    {:else}
      <p role="status">Se încarcă…</p>
    {/if}
    </div>
  </main>
{/if}

<style>
  :global(body) { margin: 0; background: #eef2f7; color: #17283e; font-family: Calibri, sans-serif; }
  main { padding: clamp(2rem, 7vh, 4.5rem) 1.25rem 1rem; }
  .card { box-sizing: border-box; max-width: 600px; margin: 0 auto;
    background: #fff; border: 1px solid #a4b3c7; border-radius: .75rem; padding: 1.5rem 1.25rem; }
  h1 { margin: 0 0 10px; font-size: 1.5rem; font-weight: 700; line-height: 1.25; }
  p.purpose { font-size: 17px; color: #4a5568; line-height: 1.5; margin: 0 0 24px; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 0 0 24px; }
  .card > [role="status"], .card > [role="alert"] { margin-top: 1rem; }
  .card > button { margin-top: 1rem; }
  form { display: grid; gap: 1rem; }
  label { display: grid; gap: .35rem; font-size: 1.2rem; }
  .consent { display: flex; align-items: flex-start; gap: .65rem; font-size: 1.1rem; line-height: 1.4; cursor: pointer; }
  .consent input { width: 1.25rem; height: 1.25rem; margin: .15rem 0 0; flex: none; }
  input, button { font: inherit; color: inherit; border: 1px solid #a4b3c7; padding: .6rem .75rem; border-radius: .45rem; }
  input { min-width: 0; }
  input[aria-invalid="true"] { border-color: #982c21; }
  button { justify-self: start; background: #dce8f8; color: #000; font-size: 1.2rem; cursor: pointer; }
  button:disabled { cursor: default; background: #e6ebf2; color: #4b5d76; }
  button:not(:disabled):hover { background: #fff0cc; border-color: #93601c; }
  :is(input, button):focus-visible { outline: 3px solid #235695; outline-offset: 3px; }
  p { margin: 0; }
  .field-error, [role="alert"] { color: #982c21; }
</style>
