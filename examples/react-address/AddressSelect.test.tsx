// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { AddressSelect } from './AddressSelect.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let form: HTMLFormElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  form = document.body.appendChild(document.createElement('form'));
  root = createRoot(form);
});
afterEach(() => {
  act(() => root.unmount());
  form.remove();
});

const list = (name: string): HTMLSelectElement => form.querySelector(`select[name=${name}]`) as HTMLSelectElement;
const names = (name: string): string[] => [...list(name).options].slice(1).map((option) => option.text);
function choose(name: string, value: string): void {
  act(() => {
    list(name).value = value;
    list(name).dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('the second list follows the first', () => {
  act(() => root.render(<AddressSelect />));
  expect(names('district_id')).toHaveLength(64);
  expect(list('upazila_id').disabled).toBe(true);
  choose('district_id', 'ds-3026');
  expect(names('upazila_id')).toContain('Savar');
  expect(names('upazila_id')).toContain('Dhaka North City Corporation');
  choose('upazila_id', 'up-30260072');
  expect(list('upazila_id').value).toBe('up-30260072');
  choose('district_id', 'ds-2019');
  expect(list('upazila_id').value).toBe('');
  expect(names('upazila_id')).not.toContain('Savar');
});

test('in Bangla', () => {
  act(() => root.render(<AddressSelect lang="bn" />));
  expect(names('district_id')).toContain('কুমিল্লা');
});

test('it renders on a server', () => {
  expect(renderToString(<AddressSelect />)).toContain('Cumilla');
});
