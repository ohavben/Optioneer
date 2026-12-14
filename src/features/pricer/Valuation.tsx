import React from 'react';
import { optionValuation } from './workerManager';
import styles from './Pricer.module.css';

// What comes back from the module: for each quantity, one number per pricing method.
type Quantity = 'NPV' | 'delta' | 'gamma' | 'theta';
type Answer = { [quantity in Quantity]?: { [method: string]: number } };

const exerciseStyles = ['European', 'American', 'Bermudan'];
const quantities: Quantity[] = ['NPV', 'delta', 'gamma', 'theta'];
const percent = (x: number) => `${+(100 * x).toFixed(2)} %`;

export function Valuation({ request, response }: optionValuation) {
  const answer = response as Answer;
  return (
    <table className={styles.valuation}>
      <caption>
        {exerciseStyles[request.excerciseStyle]} {request.optionType === 1 ? 'call' : 'put'},
        {' '}underlying {request.underlying}, strike {request.strike},
        {' '}volatility {percent(request.volatility)}, rate {percent(request.riskFreeRate)},
        {' '}dividend {percent(request.dividendYield)}, {request.settlementDate} to {request.maturityDate}
      </caption>
      <thead>
        <tr>
          <th scope="col">Method</th>
          {quantities.map(q => <th scope="col" key={q}>{q}</th>)}
        </tr>
      </thead>
      <tbody>
        {Object.keys(answer.NPV ?? {}).sort().map(method => (
          <tr key={method}>
            <th scope="row">{method}</th>
            {quantities.map(q => <td key={q}>{answer[q]?.[method]?.toFixed(q === 'NPV' ? 6 : 4)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
