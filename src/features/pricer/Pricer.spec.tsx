import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Pricer } from './Pricer';
import reducer from './pricerSlice';
import { optionValuation } from './workerManager';

// The bridge to the worker is replaced: it answers with the price that the test sets.
const mockAnalyze = jest.fn<Promise<optionValuation>, [optionValuation]>();
jest.mock('./workerManager', () => {
  let id = 0;
  return { __esModule: true, default: () => ({ analyze: (data: optionValuation) => mockAnalyze(data) }), newId: () => ++id };
});
(global as any).ResizeObserver = class { observe() {} disconnect() {} };

const all = (x: number) => ({ 'Black-Scholes': x, 'Finite-Differences': x });
const answers = (npv: number) => mockAnalyze.mockImplementation(async asked => ({ ...asked, response: { NPV: all(npv), delta: all(-0.7), gamma: all(0.09), theta: all(-0.5) } }));
const open = () => render(<Provider store={configureStore({ reducer: { option: reducer } })}><Pricer /></Provider>);
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pressPrice = () => fireEvent.click(screen.getByRole('button', { name: 'Price' }));
const largePrice = () => screen.getByRole('heading').nextElementSibling;
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 50)) });      // the price and the chart arrive

it('opens with the price of the example', async () => {
  answers(4.486113);
  open();
  expect(screen.getByText(/Loading QuantLib/)).toBeInTheDocument();
  await settle();
  expect(screen.getByRole('heading', { name: 'American put' })).toBeInTheDocument();
  expect(largePrice()).toHaveTextContent('4.4861');
  expect(screen.getByRole('figure')).toHaveAttribute('aria-busy', 'false');
  expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '36: today 4.48611, at expiry 4.48611');
});

it('gives a wrong entry a sentence and the focus, and sends nothing; the sentence goes when the entry is right', async () => {
  answers(4.486113);
  open();
  await settle();
  const sent = mockAnalyze.mock.calls.length;
  type(/Volatility/, '-20');
  pressPrice();
  const field = screen.getByLabelText(/Volatility/);
  expect(field).toHaveAccessibleDescription('Write a number above 0; 20 means 20 %.');
  await settle();
  expect(field).toHaveFocus();
  expect(mockAnalyze).toHaveBeenCalledTimes(sent);
  type(/Volatility/, '25');
  expect(field).toBeValid();
});

it('sends what was typed, and says so while the price on the page belongs to other inputs', async () => {
  answers(4.486113);
  open();
  await settle();
  type(/Strike/, '42.5');
  expect(screen.getByText(/inputs have changed/)).toBeInTheDocument();
  answers(6.1234);
  pressPrice();
  await settle();
  expect(largePrice()).toHaveTextContent('6.1234');
  expect(screen.queryByText(/inputs have changed/)).toBeNull();
  expect(mockAnalyze.mock.calls.some(([asked]) => asked.request.strike === 42.5 && asked.request.underlying === 36)).toBe(true);
});

it('shows a refusal in place of the price, with advice', async () => {
  mockAnalyze.mockRejectedValue(new Error('QuantLib refused these inputs: negative probability.'));
  open();
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent(/negative probability.*volatility is too low/);
  expect(screen.queryByRole('heading')).toBeNull();
});

it('has no maturity field for a Bermudan option', async () => {
  answers(4.360765);
  open();
  await settle();
  fireEvent.click(screen.getByRole('radio', { name: 'Bermudan' }));
  expect(screen.queryByLabelText('Maturity')).toBeNull();
  expect(screen.getByText(/3, 6, 9 and 12 months after the settlement/)).toBeInTheDocument();
});
