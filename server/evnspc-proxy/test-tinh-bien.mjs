/**
 * Kiểm thử parse lịch cúp EVNSPC: Công ty Điện lực An Giang / Điện lực Tịnh Biên.
 * In ra console số bản ghi parse được trong tuần hiện hành (T2–CN).
 */
import { fetchOutages } from './scrape.mjs';

function pad(value) {
  return String(value).padStart(2, '0');
}

function iso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function currentWeekRange(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = today.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { from: iso(monday), to: iso(sunday) };
}

const range = currentWeekRange();
const result = await fetchOutages({
  company: 'Công ty Điện lực An Giang',
  unit: 'Điện lực Tịnh Biên',
  from: range.from,
  to: range.to,
});

console.log('=== EVNSPC parse test ===');
console.log(`Company: ${result.company.name} (${result.company.code})`);
console.log(`Unit: ${result.unit.name} (${result.unit.code})`);
console.log(`Week: ${result.from} → ${result.to}`);
console.log(`Parsed records: ${result.count}`);
for (const item of result.items) {
  console.log(`- ${item.date} ${item.startTime}-${item.endTime} | ${item.area} | ${item.reason}`);
}

if (!result.count) {
  process.exitCode = 2;
}
