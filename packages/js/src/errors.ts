export type ErrorKind =
  'invalid_date' | 'invalid_number' | 'out_of_range' | 'not_found' | 'year_not_covered' | 'invalid_argument';

/** Every error the library raises on purpose. `kind` is the same in all languages. */
export class DeshkitError extends Error {
  readonly kind: ErrorKind;

  constructor(kind: ErrorKind, message: string) {
    super(message);
    this.name = 'DeshkitError';
    this.kind = kind;
  }
}
