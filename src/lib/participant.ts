export type Letter = 'A' | 'B' | 'C' | 'D';
export type Faza = 'trial' | 'real';
export type Step =
  | { pas: number; faza: Faza; tip: 'pereche'; fragmentA: string; fragmentB: string }
  | { pas: number; faza: Faza; tip: 'grila'; question: string; options: { letter: Letter; text: string }[] };

// step is null once every step is saved; chestionar tells whether the questionnaire is done.
export type Session = { enrolled: false } | {
  enrolled: true; chestionar: boolean; step: Step | null; trialTotal: number; realTotal: number;
};

// Measured in the browser with performance.now(); every timer stops at the first click on "Continuă" (or the
// button that ends a reading phase), before the request is sent. hidden_ms: total time the tab was hidden during the step.
export type PairTiming = {
  text_a_ms: number;
  text_b_ms: number;
  decision_ms: number;
  tab_hidden: boolean;
  hidden_ms: number;
};

// Quiz: grila_ms runs from the moment the question is on screen to the first click on "Continuă";
// tab_hidden tells whether the tab was hidden at any moment in that interval.
export type QuizTiming = {
  grila_ms: number;
  tab_hidden: boolean;
  hidden_ms: number;
};

export type StepTiming = PairTiming | QuizTiming;

// Questionnaire answers, stored with the exact labels shown on the page.
export const questionnaire = {
  gen: ['Feminin', 'Masculin', 'Altul', 'Prefer să nu răspund'],
  varsta: ['18-24', '25-34', '35-44', '45-54', '55+'],
  limba_materna: ['Română', 'Maghiară', 'Germană', 'Altceva'],
  lectura_placere: ['Aproape niciodată', 'Câteva cărți pe an', 'O carte pe lună', 'Mai multe cărți pe lună', 'Aproape zilnic'],
  lectura_literatura_romana: ['Niciodată', 'Rar, câteva fragmente pe an', 'Câteva cărți pe an', 'Lunar', 'Săptămânal sau mai des'],
  bac_raspuns: ['Notă', 'Nu am susținut bacalaureatul', 'Nu mai țin minte', 'Prefer să nu răspund']
} as const;

// placere_lectura and placere_literatura_liceu are scales from 1 (deloc) to 6 (foarte mult). gen_alt is optional free text, only with gen "Altul".
export type Questionnaire = {
  gen: string; gen_alt: string | null; placere_lectura: number;
  varsta: string; limba_materna: string; lectura_placere: string; lectura_literatura_romana: string;
  limba_materna_alta: string | null;
  placere_literatura_liceu: number; bac_raspuns: string; nota_bac: number | null;
};
