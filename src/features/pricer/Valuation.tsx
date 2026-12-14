import React from 'react';
import { Answer, decimals, methods, Quantity, show } from './answer';
import { optionValuation } from './workerManager';
import styles from './Result.module.css';

const quantities: [Quantity, string][] = [['NPV', 'Price'], ['delta', 'Delta'], ['gamma', 'Gamma'], ['theta', 'Theta']];

// One row for each method that the module prices this option with.
export function Valuation({ response }: optionValuation) {
  const answer = response as Answer, rows = Object.keys(methods).filter(method => method in answer.NPV);
  const column = (quantity: Quantity) => rows.map(method => answer[quantity][method]);
  const places = { NPV: decimals(column('NPV'), 7), delta: 4, gamma: decimals(column('gamma'), 4), theta: decimals(column('theta'), 4) };
  return (
    <div className={styles.methodsBox}><table className={styles.methods}>
      <caption>{rows.length === 1 ? 'By the closed formula' : 'By finite differences and by seven binomial trees'}</caption>
      <thead>
        <tr>
          <th scope="col">Method</th>
          {quantities.map(([quantity, name]) => <th scope="col" key={quantity}>{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(method => (
          <tr key={method}>
            <th scope="row">{methods[method]}</th>
            {quantities.map(([quantity]) => <td key={quantity}>{show(answer[quantity][method], places[quantity])}</td>)}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
