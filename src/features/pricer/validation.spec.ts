import { bermudanDates, check, example, Form } from './validation';

const request = (form: Partial<Form>) => check({ ...example, ...form }).request!;

it('turns the example into the option of QuantLib\'s program EquityOption', () => {
  expect(check(example)).toEqual({ errors: {}, request: {
    excerciseStyle: 1, optionType: -1, underlying: 36, strike: 40, volatility: 0.2, riskFreeRate: 0.06, dividendYield: 0,
    todaysDate: '1998-05-15', settlementDate: '1998-05-17', maturityDate: '1999-05-17',
  } });
});

it.each<[keyof Form, string, string]>([
  ['underlying', '', 'price above 0'],
  ['underlying', '0', 'price above 0'],
  ['underlying', '-5', 'price above 0'],
  ['underlying', '36 USD', 'price above 0'],
  ['underlying', '1,000', 'price above 0'],
  ['strike', '0', 'price above 0'],
  ['volatility', '0', '20 means 20 %'],
  ['riskFreeRate', 'six', '6 means 6 %'],
  ['dividendYield', '-1', '0 or more'],
  ['settlementDate', '', 'between 1902 and 2198'],
  ['settlementDate', '1998-02-30', 'between 1902 and 2198'],
  ['maturityDate', '2200-01-01', 'at the latest in 2199'],
  ['maturityDate', '1998-05-17', 'after the settlement'],
  ['maturityDate', '1997-05-17', 'after the settlement'],
])('refuses %s "%s" with a sentence, and gives no request', (field, value, sentence) => {
  const { errors, request } = check({ ...example, [field]: value });
  expect(Object.keys(errors)).toEqual([field]);
  expect(errors[field]).toContain(sentence);
  expect(request).toBeUndefined();
});

it('has a sentence for each wrong field at once', () => {
  expect(Object.keys(check({ ...example, underlying: 'x', strike: '', volatility: '-1' }).errors)).toEqual(['underlying', 'strike', 'volatility']);
});

it('reads numbers with a point or a comma, and a rate below zero', () => {
  expect(request({ underlying: '36,5' }).underlying).toBe(36.5);
  expect(request({ underlying: ' 1000.25 ' }).underlying).toBe(1000.25);
  expect(request({ strike: '.5' }).strike).toBe(0.5);
  expect(request({ strike: '0,125' }).strike).toBe(0.125);
  expect(request({ riskFreeRate: '-0.5' }).riskFreeRate).toBe(-0.005);
});

it('gives a Bermudan option the dates that the module uses, whatever the maturity field holds', () => {
  expect(bermudanDates('1998-05-17')).toEqual(['1998-08-17', '1998-11-17', '1999-02-17', '1999-05-17']);
  expect(request({ exercise: 'Bermudan', maturityDate: '' }).maturityDate).toBe('1999-05-17');
});

it('adds months as QuantLib does: to the last day of a shorter month', () => {
  expect(bermudanDates('2024-02-29')).toEqual(['2024-05-29', '2024-08-29', '2024-11-29', '2025-02-28']);
  expect(bermudanDates('2026-11-30')[0]).toBe('2027-02-28');
});

it('takes the trade date two days before the settlement, also over the end of a month', () => {
  expect(request({ settlementDate: '2027-03-01', maturityDate: '2027-06-01' }).todaysDate).toBe('2027-02-27');
});
