/**
 * @jest-environment node
 */
// The whole way of a price, in Node: the store, the bridge, worker.js and the compiled module, all as they are shipped.
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { check, example, Form } from './validation';

const shipped = (name: string) => resolve(__dirname, '../../../public', name);

// Node has no module worker like that of a browser. This one runs the text of worker.js and of the glue code, with the
// import and the export taken out, and hands over the bytes of the module.
class WorkerInNode {
  onmessage = (event: { data: string }) => {};
  private self: any = { postMessage: (data: string) => setTimeout(() => this.onmessage({ data })) };

  constructor(url: string) {
    const glue = readFileSync(shipped('optioneer.js'), 'utf8').replace(/import\.meta\.url/g, '"file:///"').replace('export default optioneer;', 'return optioneer');
    const module = new Function('require', '__dirname', glue)(require, __dirname);
    const worker = readFileSync(shipped(url), 'utf8').replace(/^import .*$/m, '');
    new Function('optioneer', 'self', worker)(() => module({ wasmBinary: readFileSync(shipped('optioneer.wasm')) }), this.self);
  }

  postMessage(data: string) { setTimeout(() => this.self.onmessage({ data })) }
}

let store: any, price: any;
beforeAll(() => {
  (global as any).Worker = WorkerInNode;
  ({ store } = require('../../app/store'));
  ({ price } = require('./pricerSlice'));
});

async function pricePage(form: Partial<Form>) {
  await store.dispatch(price(check({ ...example, ...form }).request));
  const { value, shown, curve, message } = store.getState().option;
  return { npv: value.valuations[shown]?.response.NPV, curve, message };
}

// What QuantLib's own example program prints for this option: Examples/EquityOption/EquityOption.cpp, 801 time steps.
it('prices a European put like QuantLib\'s program', async () => {
  const { npv } = await pricePage({ exercise: 'European' });
  expect(npv['Black-Scholes'].toFixed(6)).toBe('3.844308');
});

it.each<[Form['exercise'], { [method: string]: string }]>([
  ['American', { 'Finite-Differences': '4.486113', 'Binomial-Jarrow-Rudd': '4.486552', 'Binomial-Cox-Ross-Rubinstein': '4.486415', 'Additive-equiprobabilities': '4.480097',
    'Binomial-Trigeorgis': '4.486461', 'Binomial-Tian': '4.486413', 'Binomial-Leisen-Reimer': '4.486076', 'Binomial-Joshi': '4.486076' }],
  ['Bermudan', { 'Finite-Differences': '4.360765', 'Binomial-Jarrow-Rudd': '4.361174', 'Binomial-Cox-Ross-Rubinstein': '4.360861', 'Additive-equiprobabilities': '4.354455',
    'Binomial-Trigeorgis': '4.360909', 'Binomial-Tian': '4.361176', 'Binomial-Leisen-Reimer': '4.360713', 'Binomial-Joshi': '4.360713' }],
])('prices the %s put like QuantLib\'s program, by all eight methods', async (exercise, printed) => {
  const { npv } = await pricePage({ exercise });
  expect(Object.fromEntries(Object.entries<number>(npv).map(([method, value]) => [method, value.toFixed(6)]))).toEqual(printed);
}, 30000);

it('draws a line at expiry that is exactly what the option pays', async () => {
  const { curve } = await pricePage({ exercise: 'European', optionType: 'call' });
  expect(curve.map((point: any) => point.atExpiry)).toEqual(curve.map((point: any) => Math.max(point.underlying - 40, 0)));
});

it('brings back the refusal of QuantLib in its own words, and prices again after it', async () => {
  expect((await pricePage({ volatility: '0.1' })).message).toBe('QuantLib refused these inputs: negative probability.');
  expect((await pricePage({ exercise: 'European' })).npv['Black-Scholes'].toFixed(6)).toBe('3.844308');
});
