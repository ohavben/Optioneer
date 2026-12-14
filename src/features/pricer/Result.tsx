import React from 'react';
import { useAppSelector } from '../../app/hooks';
import { selectOption, selectValuation } from './pricerSlice';
import { Valuation } from './Valuation';

// The valuation of the last request, or the sentence that came back instead of it.
export function Result() {
  const { status, message } = useAppSelector(selectOption);
  const valuation = useAppSelector(selectValuation);

  if (status === 'failed') return <p role="alert">{message}</p>;
  if (!valuation) return <p role="status">Loading QuantLib and pricing…</p>;
  return <Valuation {...valuation} />;
}
