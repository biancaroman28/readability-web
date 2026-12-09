export type Letter = 'A' | 'B' | 'C' | 'D';
// Trial screens carry trial: { k, total }; real steps never do.
type TrialInfo = { trial?: { k: number; total: number } };
export type Step = (
  | { pas: number; tip: 'pereche'; fragmentA: string; fragmentB: string }
  | { pas: number; tip: 'grila'; question: string; options: { letter: Letter; text: string }[] }
) & TrialInfo;

// intro is set once the trial is done and no real answer is saved yet.
export type Session = { enrolled: false } | { enrolled: true; step: Step | null; total: number; intro?: true };


export type PairTiming = {
  text_a_ms: number;
  text_b_ms: number;
  decision_ms: number;
  tab_hidden: boolean;
};
