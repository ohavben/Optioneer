import { configureStore } from '@reduxjs/toolkit';
import reducer, { price } from './pricerSlice';
import { check, example } from './validation';
import { optionValuation } from './workerManager';

// The bridge to the worker is replaced: each test says what comes back.
const mockAnalyze = jest.fn<Promise<optionValuation>, [optionValuation]>();
jest.mock('./workerManager', () => {
  let id = 0;
  return { __esModule: true, default: () => ({ analyze: (data: optionValuation) => mockAnalyze(data) }), newId: () => ++id };
});

const request = check(example).request!;
const answer = (asked: optionValuation, npv: number) => ({ ...asked, response: {
  NPV: { 'Black-Scholes': npv, 'Finite-Differences': npv }, delta: { 'Finite-Differences': -0.5 }, gamma: {}, theta: {},
} });
const newStore = () => configureStore({ reducer: { option: reducer } });
const shownPrice = (store: ReturnType<typeof newStore>) => {
  const { value, shown } = store.getState().option;
  return (value.valuations[shown]?.response as any)?.NPV['Finite-Differences'];
};

it('starts with nothing on the page', () => {
  expect(newStore().getState().option).toMatchObject({ shown: 0, status: 'idle', message: '', curve: [] });
});

it('puts the price on the page, and after it every point of the chart', async () => {
  mockAnalyze.mockImplementation(async asked => answer(asked, 100 - asked.request.underlying));
  const store = newStore(), done = store.dispatch(price(request));
  expect(store.getState().option.status).toBe('loading');
  await done;
  const { status, curve } = store.getState().option;
  expect(status).toBe('idle');
  expect(shownPrice(store)).toBe(64);
  expect(curve).toHaveLength(21);
  expect(curve.every(point => point.today === 100 - point.underlying && point.atExpiry === 100 - point.underlying && point.delta === -0.5)).toBe(true);
});

it('asks for the value at expiry with the European formula and no time left', async () => {
  mockAnalyze.mockImplementation(async asked => answer(asked, 1));
  await newStore().dispatch(price(request));
  const atExpiry = mockAnalyze.mock.calls.map(([asked]) => asked.request).filter(asked => asked.maturityDate === asked.settlementDate);
  expect(atExpiry).toHaveLength(21);
  expect(atExpiry.every(asked => asked.excerciseStyle === 0)).toBe(true);
});

it('takes the old price off the page when a request is refused, and keeps the sentence', async () => {
  mockAnalyze.mockImplementation(async asked => answer(asked, 4));
  const store = newStore();
  await store.dispatch(price(request));
  mockAnalyze.mockRejectedValue(new Error('QuantLib refused these inputs: negative probability.'));
  await store.dispatch(price(request));
  expect(store.getState().option).toMatchObject({ status: 'failed', shown: 0, message: 'QuantLib refused these inputs: negative probability.' });
});

it('calls an answer without a number a failure', async () => {
  mockAnalyze.mockImplementation(async asked => answer(asked, null as any));
  const store = newStore();
  await store.dispatch(price(request));
  expect(store.getState().option).toMatchObject({ status: 'failed', message: 'QuantLib returned no number for these inputs.' });
});

it('lets the last request win, in whatever order the answers come', async () => {
  const waiting: (() => void)[] = [];
  mockAnalyze.mockImplementation(asked => new Promise(resolve => waiting.push(() => resolve(answer(asked, asked.request.underlying)))));
  const store = newStore();
  store.dispatch(price({ ...request, underlying: 1 }));
  store.dispatch(price({ ...request, underlying: 2 }));
  waiting[1]();
  await new Promise(resolve => setTimeout(resolve));
  waiting[0]();
  await new Promise(resolve => setTimeout(resolve));
  expect(shownPrice(store)).toBe(2);
});

it('keeps the price when the chart cannot be finished, and says why', async () => {
  mockAnalyze.mockImplementationOnce(async asked => answer(asked, 4)).mockRejectedValue(new Error('No answer.'));
  const store = newStore();
  await store.dispatch(price(request));
  expect(shownPrice(store)).toBe(4);
  expect(store.getState().option).toMatchObject({ status: 'idle', curveMessage: 'No answer.' });
});
