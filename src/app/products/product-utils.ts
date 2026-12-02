import { FinancialProduct } from './product.model';

export function todayISO(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

/** Acepta el día inicial de una fecha ISO, sin convertirlo de zona horaria. */
export function dateOnly(value: string): string {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const [year, month, date] = day.split('-').map(Number);
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || date < 1 || date > new Date(Date.UTC(year, month, 0)).getUTCDate()) return '';
  return day;
}

export function nextYear(value: string): string {
  const day = dateOnly(value);
  if (!day) return '';
  const [year, month, date] = day.split('-').map(Number);
  if (year === 9999) return '';
  const max = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return [year + 1, String(month).padStart(2, '0'), String(Math.min(date, max)).padStart(2, '0')].join('-');
}
export function displayDate(value: string): string {
  const day = dateOnly(value);
  return day ? day.split('-').reverse().join('/') : '—';
}
function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('es');
}
export function filterProducts(products: readonly FinancialProduct[], query: string): FinancialProduct[] {
  const search = normalize(query);
  return search ? products.filter(p => [p.id, p.name, p.description].some(value => normalize(value).includes(search))) : [...products];
}
export function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('') || 'PF';
}
