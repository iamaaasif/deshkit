// Promise a delivery date: orders after 2 pm count from the next day, and only working days count.
//   node delivery-dates.mjs [order date] [hour]
import { addWorkingDays, formatBanglaDate, holidays, isWorkingDay, nextWorkingDay } from 'deshkit';

const DAYS = { 'Inside Dhaka': 1, 'Other cities': 3, 'Rest of the country': 5 };
const CLOSES_AT = 14;

const [date = '2027-03-07', hour = '15'] = process.argv.slice(2);

// The day we start to pack: today when we are open and it is not too late, or else the next working day.
const start = isWorkingDay(date) && Number(hour) < CLOSES_AT ? date : nextWorkingDay(date);

console.log(`Ordered ${date} at ${hour}:00, packed on ${start}`);
for (const [zone, days] of Object.entries(DAYS)) {
  const arrives = addWorkingDays(start, days);
  // A lunar holiday that is only scheduled can still move by a day, and the delivery with it.
  const years = new Set([date, arrives].map((d) => Number(d.slice(0, 4))));
  const moon = [...years]
    .flatMap((year) => holidays(year))
    .filter((h) => h.lunar && h.status === 'scheduled' && h.closes.length > 0 && h.date >= date && h.date <= arrives);
  const names = [...new Set(moon.map((h) => h.nameEn))].join(', ');
  const note = moon.length ? `  (can change with the moon: ${names})` : '';
  console.log(`${zone.padEnd(20)} ${arrives}  ${formatBanglaDate(arrives, { weekday: true })}${note}`);
}
