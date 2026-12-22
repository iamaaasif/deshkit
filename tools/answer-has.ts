const plain = (text: string): string => text.toLowerCase().replaceAll(',', '').replace(/[‘’]/g, "'");

/**
 * Whether an answer has everything in `wanted`. An item that is a list needs only one of its texts.
 * Whole words only, so that `no` is not found in `now`. Commas and capital letters do not matter.
 */
export function answerHas(answer: string, wanted: (string | string[])[]): boolean {
  const text = plain(answer);
  const has = (option: string): boolean => {
    const escaped = plain(option).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escaped}(?![\\p{L}\\p{M}\\p{N}])`, 'u').test(text);
  };
  return wanted.every((item) => [item].flat().some(has));
}
