export type Letter = 'A' | 'B' | 'C' | 'D';
export type Step =
  | { pas: number; tip: 'pereche'; fragmentA: string; fragmentB: string }
  | { pas: number; tip: 'grila'; question: string; options: { letter: Letter; text: string }[] };

export type Session = { enrolled: false } | { enrolled: true; step: Step | null; total: number };


export type PairTiming = {
  text_a_ms: number;
  text_b_ms: number;
  decision_ms: number;
  tab_hidden: boolean;
};
