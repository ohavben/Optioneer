import { Request } from './validation';

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 864e5;

// A step of 1, 2 or 5 (times a power of ten) that goes about `count` times into `length`.
export function roundStep(length: number, count: number): number {
  const rough = length / count, power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map(n => n * power).reduce((best, step) => Math.abs(Math.log(step / rough)) < Math.abs(Math.log(best / rough)) ? step : best);
}

export function multiples(step: number, from: number, to: number): number[] {
  const first = Math.ceil(from / step - 1e-9), last = Math.floor(to / step + 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

// The prices of the underlying at which the chart is computed: two to three dozen round numbers around the strike, as
// far as the price may well travel until the maturity, and with them the strike, where the line at expiry has its
// corner, and the price in the form.
export function underlyings({ strike, underlying, volatility, settlementDate, maturityDate }: Request): number[] {
  const reach = Math.min(0.75, Math.max(0.1, 2.5 * volatility * Math.sqrt(days(settlementDate, maturityDate) / 365)));
  const from = Math.min(strike * (1 - reach), underlying * 0.95), to = Math.max(strike * (1 + reach), underlying * 1.05);
  const prices = new Set([...multiples(roundStep(to - from, 24), from, to), strike, underlying]);
  return Array.from(prices).filter(price => price > 0).sort((a, b) => a - b);
}
