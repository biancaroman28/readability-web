export type Letter = 'A' | 'B' | 'C' | 'D';
export type Faza = 'trial' | 'real';
export type Step =
  | { pas: number; faza: Faza; tip: 'pereche'; fragmentA: string; fragmentB: string }
  | { pas: number; faza: Faza; tip: 'grila'; question: string; options: { letter: Letter; text: string }[] };

// step is null once every step is saved; chestionar tells whether the questionnaire is done.
export type Session = { enrolled: false } | {
  enrolled: true; chestionar: boolean; step: Step | null; trialTotal: number; realTotal: number;
};

export type PairTiming = {
  text_a_ms: number;
  text_b_ms: number;
  decision_ms: number;
  tab_hidden: boolean;
};

// Questionnaire answers, stored with the exact labels shown on the page.
export const questionnaire = {
  varsta: ['18-24', '25-34', '35-44', '45-54', '55 sau peste'],
  limba_materna: ['Română', 'Maghiară', 'Altă limbă', 'Româna și o altă limbă (de la naștere)'],
  lectura_placere: ['Aproape niciodată', 'Câteva cărți pe an', 'O carte pe lună', 'Mai multe cărți pe lună', 'Aproape zilnic'],
  lectura_literatura_romana: ['Niciodată', 'Rar, câteva fragmente pe an', 'Câteva cărți pe an', 'Lunar', 'Săptămânal sau mai des'],
  bac_raspuns: ['Notă', 'Nu am susținut bacalaureatul', 'Nu mai țin minte', 'Prefer să nu răspund']
} as const;

export type Questionnaire = {
  varsta: string; limba_materna: string; lectura_placere: string; lectura_literatura_romana: string;
  placere_literatura_liceu: number; bac_raspuns: string; nota_bac: number | null;
};
