// Everything in Bangla that a native reader has to check, on one page: node tools/review-sheet.mjs > build/review-sheet.md
// Needs: pnpm build.
import { readFileSync } from 'node:fs';
import * as d from '../packages/js/dist/index.mjs';

const root = new URL('..', import.meta.url).pathname;
const line = (...cells) => console.log(`| ${cells.join(' | ')} |`);
const table = (...heads) => {
  line(...heads);
  line(...heads.map(() => '---'));
};

console.log('# Bangla to read\n\nWrite down what is wrong. What is not mentioned counts as right.\n');
console.log('## Divisions and districts\n');
table('Division', 'বিভাগ', 'Districts');
for (const v of d.listPlaces('division')) {
  line(
    v.nameEn,
    v.nameBn,
    d
      .children(v.id)
      .map((p) => `${p.nameEn} ${p.nameBn}`)
      .join(', '),
  );
}
console.log('\n## City corporations\n');
for (const c of d.listPlaces('city_corporation')) console.log(`- ${c.nameEn}: ${c.nameBn}`);
console.log('\n## Upazilas\n');
table('District', 'Upazilas');
for (const v of d.listPlaces('district')) {
  const names = d.children(v.id, { level: 'upazila' }).map((p) => `${p.nameEn} ${p.nameBn ?? '(none)'}`);
  line(`${v.nameEn} ${v.nameBn}`, names.join(', '));
}
console.log('\n## Numbers 0 to 99 in words\n');
table('', ...Array.from({ length: 10 }, (_, i) => i));
for (let tens = 0; tens < 100; tens += 10) {
  line(d.toBanglaDigits(tens), ...Array.from({ length: 10 }, (_, i) => d.numberToWords(tens + i, { lang: 'bn' })));
}
console.log('\n## Amounts for a cheque\n');
for (const n of ['1', '0.50', '105', '1250.75', '100000', '12345678', '1000000000'])
  console.log(`- ${d.formatMoney(n, { digits: 'bangla' })}: ${d.amountToWords(n, { lang: 'bn' })}`);
console.log('\n## Dates\n');
for (const day of ['2026-04-14', '2026-08-31', '2026-12-16', '2027-02-21', '2028-03-01'])
  console.log(`- ${day}: ${d.formatBanglaDate(day, { weekday: true })}`);
console.log('\nMonths, seasons and days:\n');
for (let m = 1; m <= 12; m++) {
  const date = d.fromBanglaDate(1433, m, 1);
  console.log(`- ${d.formatBanglaDate(date)}: ${d.season(m).bn}`);
}
console.log('\n## Holidays of 2027\n');
for (const h of d.holidays(2027)) console.log(`- ${h.date} ${h.nameEn}: ${h.nameBn}`);
console.log('\n## Banks\n');
for (const b of d.banks()) console.log(`- ${b.nameEn}: ${b.nameBn}`);
console.log('\n## Universities\n');
for (const u of d.universities()) console.log(`- ${u.nameEn}: ${u.nameBn}`);
console.log('\n## Railway and metro stations\n\nThe English names with a star were written by hand from the Bangla.\n');
const byHand = readFileSync(`${root}data/overrides.csv`, 'utf8')
  .split('\n')
  .filter((l) => l.includes('written in Latin letters by hand'))
  .map((l) => l.split(',')[3]);
for (const v of d.listPlaces('district')) {
  const names = d.railwayStations({ districtId: v.id });
  const star = (s) => (byHand.includes(s.nameEn) ? '*' : '');
  if (names.length)
    console.log(`- **${v.nameEn}:** ${names.map((s) => `${s.nameEn}${star(s)} ${s.nameBn}`).join(', ')}`);
}
console.log('\n## Airports\n');
for (const a of d.airports()) console.log(`- ${a.nameEn}: ${a.nameBn}`);
console.log('\n## Messages of the Laravel package\n\n```php');
console.log(readFileSync(`${root}packages/laravel/lang/bn/validation.php`, 'utf8').trim());
console.log('```');
