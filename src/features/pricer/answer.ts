import { optionValuation } from './workerManager';

// What the module answers: for each quantity, one number for each pricing method (null: no number).
export type Quantity = 'NPV' | 'delta' | 'gamma' | 'theta';
export type Answer = { [quantity in Quantity]: { [method: string]: number | null } };

// The method whose price stands first: the closed formula where there is one, otherwise the finite differences.
export const mainMethod = ({ request }: optionValuation) => request.excerciseStyle === 0 ? 'Black-Scholes' : 'Finite-Differences';

export function mainNumber(valuation: optionValuation, quantity: Quantity): number | null {
  return (valuation.response as Answer)[quantity]?.[mainMethod(valuation)] ?? null;
}

// The module's keys, in the order and the words of the page.
export const methods: { [key: string]: string } = {
  'Black-Scholes': 'Black–Scholes',
  'Finite-Differences': 'Finite differences',
  'Additive-equiprobabilities': 'Additive equiprobabilities',
  'Binomial-Cox-Ross-Rubinstein': 'Cox–Ross–Rubinstein',
  'Binomial-Jarrow-Rudd': 'Jarrow–Rudd',
  'Binomial-Joshi': 'Joshi',
  'Binomial-Leisen-Reimer': 'Leisen–Reimer',
  'Binomial-Tian': 'Tian',
  'Binomial-Trigeorgis': 'Trigeorgis',
};

// As many decimals as the largest of the numbers needs for `digits` significant digits, the same for all of them, and
// at least two.
export function decimals(numbers: (number | null)[], digits: number): number {
  const largest = Math.max(...numbers.map(x => Math.abs(x ?? 0)));
  return largest > 0 ? Math.min(10, Math.max(2, digits - 1 - Math.floor(Math.log10(largest)))) : 2;
}

export const show = (x: number | null, places: number) => x === null ? 'none' : x.toFixed(places);
