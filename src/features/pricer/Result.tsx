import React from 'react';
import { useAppSelector } from '../../app/hooks';
import { decimals, mainNumber, show } from './answer';
import { selectOption, selectValuation } from './pricerSlice';
import { bermudanDates } from './validation';
import { Valuation } from './Valuation';
import { ValueChart } from './ValueChart';
import styles from './Result.module.css';

const exerciseStyles = ['European', 'American', 'Bermudan'];
const percent = (x: number) => `${+(100 * x).toFixed(4)} %`;

// What the visitor can do about a refusal, where the module's own words do not say it.
const advice: { [reason: string]: string } = {
  'negative probability': 'The volatility is too low for the binomial trees at this rate and this time: try a higher one, or a European option.',
};

export function Result() {
  const { status, message, curve, curveMessage } = useAppSelector(selectOption);
  const valuation = useAppSelector(selectValuation);

  if (status === 'failed') return (
    <section className={styles.result} aria-label="Result">
      <p role="alert" className={styles.refusal}>{message} {Object.keys(advice).filter(reason => message.includes(reason)).map(reason => advice[reason])}</p>
    </section>
  );
  if (!valuation) return <section className={styles.result} aria-label="Result"><p role="status">Loading QuantLib and pricing…</p></section>;

  const { request } = valuation, number = (quantity: 'NPV' | 'delta' | 'gamma' | 'theta') => mainNumber(valuation, quantity);
  return (
    <section className={styles.result} aria-label="Result">
      <div className={styles.head} aria-live="polite" aria-atomic="true">
        <div>
          <h2>{exerciseStyles[request.excerciseStyle]} {request.optionType === 1 ? 'call' : 'put'}</h2>
          <p className={styles.price}>{show(number('NPV'), decimals([number('NPV')], 5))}</p>
        </div>
        <dl>
          <div><dt>Delta</dt><dd>{show(number('delta'), 4)}</dd></div>
          <div><dt>Gamma</dt><dd>{show(number('gamma'), decimals([number('gamma')], 4))}</dd></div>
          <div><dt>Theta, per year</dt><dd>{show(number('theta'), decimals([number('theta')], 4))}</dd></div>
        </dl>
        <p className={styles.inputs}>
          Underlying {request.underlying}, strike {request.strike}, volatility {percent(request.volatility)}, rate {percent(request.riskFreeRate)},
          dividend yield {percent(request.dividendYield)}, from <time>{request.settlementDate}</time>{' '}
          {request.excerciseStyle === 2
            ? <>with exercise on {bermudanDates(request.settlementDate).map((date, i) => <React.Fragment key={date}>{['', ', ', ', ', ' or '][i]}<time>{date}</time></React.Fragment>)}</>
            : <>to <time>{request.maturityDate}</time></>}, by {request.excerciseStyle === 0 ? 'the Black–Scholes formula' : 'finite differences'}.
        </p>
      </div>
      <Valuation {...valuation} />
      <ValueChart points={curve} request={request} message={curveMessage} />
    </section>
  );
}
