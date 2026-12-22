import { DeshkitError } from './errors.ts';

/** Check that an option is one of the allowed values. */
export function oneOf<T extends string>(name: string, value: T, allowed: readonly T[]): T {
  if (!allowed.includes(value)) throw new DeshkitError('invalid_argument', `${name} must be ${allowed.join(', ')}`);
  return value;
}

export function whole(name: string, value: number, min: number, max: number): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new DeshkitError('invalid_argument', `${name} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

export function text(name: string, value: unknown): string {
  if (typeof value !== 'string') throw new DeshkitError('invalid_argument', `${name} must be a string`);
  return value;
}
