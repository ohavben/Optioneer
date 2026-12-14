import pricer, { optionValuation } from './workerManager';

// A worker that answers only when the test says so.
let worker: StillWorker;
class StillWorker {
  onmessage = (event: { data: string }) => {};
  onerror = () => {};
  sent: any[] = [];
  constructor() { worker = this }
  postMessage(data: string) { this.sent.push(JSON.parse(data)) }
  answer(index: number, fields = {}) { this.onmessage({ data: JSON.stringify({ ...this.sent[index], ...fields }) }) }
}
(global as any).Worker = StillWorker;

const ask = (id: number, excerciseStyle: 0 | 1 | 2 = 0): optionValuation => ({ response: {}, errors: {}, request: {
  id, excerciseStyle, todaysDate: '1998-05-15', settlementDate: '1998-05-17', maturityDate: '1999-05-17',
  optionType: -1, underlying: 36, strike: 40, dividendYield: 0, riskFreeRate: 0.06, volatility: 0.2,
} });

it('hands the volatility to the module under the name that the module reads, and takes it back', async () => {
  const answer = pricer('worker.js').analyze(ask(1));
  expect(worker.sent[0].request).toMatchObject({ optionPrice: 0.2 });
  expect(worker.sent[0].request).not.toHaveProperty('volatility');
  worker.answer(0);
  expect((await answer).request).toEqual(ask(1).request);
});

it('gives each answer to the request with its id, in whatever order they come', async () => {
  const { analyze } = pricer('worker.js'), first = analyze(ask(1)), second = analyze(ask(2));
  worker.answer(1, { response: { NPV: 'second' } });
  worker.answer(0, { response: { NPV: 'first' } });
  expect([(await first).response, (await second).response]).toEqual([{ NPV: 'first' }, { NPV: 'second' }]);
});

it('corrects the two names of a Bermudan answer', async () => {
  const answer = pricer('worker.js').analyze(ask(1, 2));
  worker.answer(0, { response: { NPV: { 'Heston-semi-analytic': 4.361176, 'Finite-differences': 4.360765 } } });
  expect((await answer).response).toEqual({ NPV: { 'Binomial-Tian': 4.361176, 'Finite-Differences': 4.360765 } });
});

it('rejects with the sentence of an error', async () => {
  const answer = pricer('worker.js').analyze(ask(1));
  worker.answer(0, { errors: { message: 'QuantLib refused these inputs: strike must be positive.' } });
  await expect(answer).rejects.toThrow('strike must be positive');
});

it('does not wait for ever: it gives up, and an answer that comes later does no harm', async () => {
  await expect(pricer('worker.js', 30).analyze(ask(1))).rejects.toThrow('No answer from the pricing module after 0.03 seconds.');
  expect(() => worker.answer(0)).not.toThrow();
});

it('rejects everything at once when the worker cannot run', async () => {
  const { analyze } = pricer('worker.js'), waiting = analyze(ask(1));
  worker.onerror();
  await expect(waiting).rejects.toThrow('could not run in this browser');
  await expect(analyze(ask(2))).rejects.toThrow('could not run in this browser');
});
