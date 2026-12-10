import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const index = await readFile('build/index.html', 'utf8');
assert.match(index, /Studiu despre dificultatea textelor literare/);
const markers = [
  'raspuns_corect', 'exp_readability25.csv', 'selected_texts.csv', 'verificare_ordine_40.csv', 'selected_texts_160.csv', 'readability_40_100.csv', 'selected_texts_150_sampling.csv',
  'readability_45_100.csv', 'selected_texts_200.csv', 'grile_200_verificare.csv', 'Pub Year', 'n_cuvinte', 'trial.json', 'readability_exp.csv', 'raspuns_corect_a', 'autor_a', 'titlu_a', 'text_id_a', 'sb_secret_',
  'SUPABASE_SECRET_KEY', 'READABILITY_SERVICE_KEY'
];
let files = 0;
for (const file of await readdir('build', { recursive: true, withFileTypes: true })) {
  if (file.isDirectory()) continue;
  assert.ok(file.isFile() && /\.(?:html|js|css|json)$/.test(file.name), 'Fișier neașteptat: ' + file.name);
  const content = await readFile(join(file.parentPath, file.name), 'utf8');
  for (const marker of markers) assert.ok(!content.includes(marker), 'Conținut privat în ' + file.name);
  files++;
}
console.log(files + ' fișiere statice verificate.');

