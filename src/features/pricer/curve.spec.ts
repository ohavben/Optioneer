import { roundStep, underlyings } from './curve';
import { check, example, Form } from './validation';

const prices = (form: Partial<Form>) => underlyings(check({ ...example, ...form }).request!);

it('takes round prices on both sides of the strike', () => {
  expect(prices({})).toEqual([20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60]);
});

it('always has the strike and the price of the form among them, in order and above zero', () => {
  for (const [underlying, strike] of [['101.37', '99.5'], ['5', '500'], ['3000', '20'], ['0.013', '0.01']]) {
    const all = prices({ underlying, strike });
    expect(all).toEqual(expect.arrayContaining([+underlying, +strike]));
    expect(all).toEqual([...all].sort((a, b) => a - b));
    expect(all[0]).toBeGreaterThan(0);
    expect(all.length).toBeLessThanOrEqual(40);
  }
});

it('looks less far when the price cannot travel far', () => {
  const all = prices({ volatility: '5', maturityDate: '1998-06-17' });
  expect(all[0]).toBeGreaterThan(30);
  expect(all[all.length - 1]).toBeLessThan(46);
});

it('steps by 1, 2 or 5 times a power of ten', () => {
  expect([roundStep(40, 24), roundStep(1, 24), roundStep(2600, 24), roundStep(20, 5)]).toEqual([2, 0.05, 100, 5]);
});
