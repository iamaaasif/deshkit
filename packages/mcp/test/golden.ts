import file from './golden.json' with { type: 'json' };

/** A question, the tool call that answers it, and the words that a right answer has. */
export interface Golden {
  question: string;
  tool: string;
  input: object;
  /** Every text has to be in the answer. For an inner list, one of them. */
  answer_has: (string | string[])[];
  /** The tool refuses, because there is no data. */
  error: boolean;
  text: string;
}

export const golden: Golden[] = file as Golden[];
