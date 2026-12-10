<script lang="ts">
  // Same double-click guard as the experiment screens.
  const SCREEN_GUARD_MS = 800;

  import { questionnaire, type Questionnaire } from './participant';

  let { pending, error, onsubmit, onleave }: {
    pending: boolean; error: string;
    onsubmit: (answers: Questionnaire) => void | Promise<void>; onleave: () => void
  } = $props();

  let gen = $state('');
  let genAlta = $state('');
  let varsta = $state('');
  let limba = $state('');
  let limbaAlta = $state('');
  let lectura = $state('');
  let lecturaRo = $state('');
  let placereLectura = $state<number>();
  let placere = $state<number>();
  let bac = $state('');
  let nota = $state('');

  // 1,00–10,00 with a comma or a dot and at most two decimals.
  const grade = $derived.by(() => {
    const text = nota.trim().replace(',', '.');
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return null;
    const value = Number(text);
    return value >= 1 && value <= 10 ? value : null;
  });
  const gradeInvalid = $derived(bac === 'Notă' && nota.trim() !== '' && grade === null);
  const otherLanguage = $derived(limbaAlta.trim().replace(/\s+/g, ' '));
  const otherGender = $derived(genAlta.trim().replace(/\s+/g, ' '));
  const complete = $derived(!!gen && placereLectura !== undefined && !!varsta && !!limba && (limba !== 'Altceva' || otherLanguage.length > 0) && !!lectura && !!lecturaRo && placere !== undefined &&
    !!bac && (bac !== 'Notă' || grade !== null));

  let guarded = $state(true);
  $effect(() => {
    const timer = setTimeout(() => { guarded = false; }, SCREEN_GUARD_MS);
    return () => clearTimeout(timer);
  });
  let busy = false;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || guarded || pending || !complete) return;
    busy = true;
    try {
      await onsubmit({
        gen, gen_alt: gen === 'Altul' && otherGender ? otherGender : null, placere_lectura: placereLectura!,
        varsta, limba_materna: limba, limba_materna_alta: limba === 'Altceva' ? otherLanguage : null,
        lectura_placere: lectura, lectura_literatura_romana: lecturaRo,
        placere_literatura_liceu: placere!, bac_raspuns: bac, nota_bac: bac === 'Notă' ? grade : null
      });
    } finally {
      busy = false;
    }
  }

  // Both liking questions use the same 1-6 scale.
  const scale = [1, 2, 3, 4, 5, 6];
</script>

<main>
  <h1>Chestionar</h1>
  <form onsubmit={submit} aria-busy={pending} novalidate>
    <fieldset>
      <legend>1. Genul</legend>
      {#each questionnaire.gen as option}
        {#if option === 'Altul'}
          <label class="choice grade">
            <input type="radio" name="gen" value="Altul" bind:group={gen} />
            <span>Altul:</span>
            <input class="grade-input other-input" type="text" maxlength="100" autocomplete="off" placeholder="opțional"
              aria-label="Genul, dacă ai ales „Altul” (opțional)" bind:value={genAlta} oninput={() => { gen = 'Altul'; }} />
          </label>
        {:else}
          <label class="choice"><input type="radio" name="gen" value={option} bind:group={gen} onchange={() => { genAlta = ''; }} /> {option}</label>
        {/if}
      {/each}
    </fieldset>

    <fieldset>
      <legend>2. Vârsta</legend>
      {#each questionnaire.varsta as option}
        <label class="choice"><input type="radio" name="varsta" value={option} bind:group={varsta} /> {option}</label>
      {/each}
    </fieldset>

    <fieldset>
      <legend>3. Limba maternă</legend>
      {#each questionnaire.limba_materna.slice(0, -1) as option}
        <label class="choice"><input type="radio" name="limba" value={option} bind:group={limba} onchange={() => { limbaAlta = ''; }} /> {option}</label>
      {/each}
      <label class="choice grade">
        <input type="radio" name="limba" value="Altceva" bind:group={limba} />
        <span>Altceva:</span>
        <input class="grade-input other-input" type="text" maxlength="100" autocomplete="off" placeholder="scrie limba"
          aria-label="Altă limbă maternă" bind:value={limbaAlta} oninput={() => { limba = 'Altceva'; }} />
      </label>
    </fieldset>

    <fieldset>
      <legend>4. Cât de mult citești de plăcere, în general?</legend>
      {#each questionnaire.lectura_placere as option}
        <label class="choice"><input type="radio" name="lectura" value={option} bind:group={lectura} /> {option}</label>
      {/each}
    </fieldset>

    <fieldset>
      <legend>5. Cât de des citești literatură română, fie clasică, fie contemporană (în afara obligațiilor școlare)?</legend>
      {#each questionnaire.lectura_literatura_romana as option}
        <label class="choice"><input type="radio" name="lectura-ro" value={option} bind:group={lecturaRo} /> {option}</label>
      {/each}
    </fieldset>

    <fieldset>
      <legend>6. Cât de mult îți place să citești?</legend>
      <p class="hint">1 = deloc, 6 = foarte mult</p>
      <div class="scale">
        {#each scale as value}
          <label class="choice"><input type="radio" name="placere-lectura" value={value} bind:group={placereLectura} /> {value}</label>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>7. Ți-a plăcut literatura română la liceu?</legend>
      <p class="hint">1 = deloc, 6 = foarte mult</p>
      <div class="scale">
        {#each scale as value}
          <label class="choice"><input type="radio" name="placere" value={value} bind:group={placere} /> {value}</label>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>8. Ce notă ai luat la examenul de bacalaureat la limba și literatura română?</legend>
      <label class="choice grade">
        <input type="radio" name="bac" value="Notă" bind:group={bac} />
        <span>Nota:</span>
        <input class="grade-input" type="text" inputmode="decimal" autocomplete="off" placeholder="de exemplu 8,75"
          aria-label="Nota la bacalaureat, între 1,00 și 10,00" aria-invalid={gradeInvalid}
          bind:value={nota} oninput={() => { bac = 'Notă'; }} />
      </label>
      {#if gradeInvalid}<p class="field-error" role="alert">Introdu o notă între 1,00 și 10,00, cu cel mult două zecimale.</p>{/if}
      {#each questionnaire.bac_raspuns.slice(1) as option}
        <label class="choice"><input type="radio" name="bac" value={option} bind:group={bac} onchange={() => { nota = ''; }} /> {option}</label>
      {/each}
    </fieldset>

    {#if error}<p class="field-error" role="alert">{error}</p>{/if}
    <div class="actions">
      <button class="primary" disabled={guarded || pending || !complete}>{pending ? 'Se salvează…' : 'Continuă'}</button>
      <button type="button" class="leave" disabled={guarded} onclick={onleave}>Ieși din sesiune</button>
    </div>
  </form>
</main>

<style>
  main { max-width: 42rem; margin: 0 auto; padding: clamp(2rem, 6vh, 4rem) 1.25rem 2rem; font-size: 1.15rem; line-height: 1.4; }
  h1 { margin: 0 0 1rem; font-size: 1.5rem; }
  form { display: grid; gap: 1rem; }
  fieldset { margin: 0; background: #fff; border: 1px solid #a4b3c7; border-radius: .75rem; padding: 1rem 1.25rem; display: grid; gap: .35rem; }
  legend { float: left; width: 100%; padding: 0; margin-bottom: .5rem; font-weight: 600; }
  .hint { margin: 0 0 .25rem; color: #4b5d76; font-size: 1rem; }
  .choice { display: flex; align-items: center; gap: .6rem; min-height: 2.5rem; cursor: pointer; }
  .choice input[type="radio"] { width: 1.25rem; height: 1.25rem; margin: 0; flex: none; }
  .scale { display: flex; flex-wrap: wrap; gap: .25rem 1.5rem; }
  .grade { flex-wrap: wrap; }
  .grade-input { font: inherit; width: 9rem; padding: .45rem .6rem; border: 1px solid #a4b3c7; border-radius: .45rem; }
  .other-input { width: 14rem; max-width: 100%; }
  .grade-input[aria-invalid="true"] { border-color: #982c21; }
  .field-error { margin: 0; color: #982c21; font-size: 1rem; }
  .actions { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
  button { font: inherit; font-size: 1.2rem; color: #000; border: 1px solid #a4b3c7; padding: .6rem 1rem; border-radius: .45rem; background: #dce8f8; cursor: pointer; }
  button:disabled { cursor: default; background: #e6ebf2; color: #4b5d76; }
  button:not(:disabled):hover { background: #fff0cc; border-color: #93601c; }
  .leave { background: #fff; }
  :is(input, button):focus-visible { outline: 3px solid #235695; outline-offset: 3px; }
</style>
