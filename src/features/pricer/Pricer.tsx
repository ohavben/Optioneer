import React from 'react';

import { useAppSelector, useAppDispatch } from '../../app/hooks';
import { addValuationAsync, selectMessage, selectOption } from './pricerSlice';
import { Valuation } from './Valuation';
import styles from './Pricer.module.css';

export function Pricer() {
  const option = useAppSelector(selectOption);
  const message = useAppSelector(selectMessage);
  const dispatch = useAppDispatch();
/*  
onClick={() => dispatch(addValuationAsync({
            "request": {
                "excerciseStyle": 2,
                "id":performance.now(),
                "todaysDate":"1998-05-15",
                "settlementDate": "1998-05-17",
                "maturityDate": "1999-05-17",
                "optionType":1,
                "underlying": 36,
                "strike": 40,
                "dividendYield": 0,
                "riskFreeRate": 0.06,
                "volatility": 0.20
            },
            "response":{},
            "errors":{}
        }))}
*/
  return (
    <div>
      <div className={styles.row}>
        <button
          className={styles.button}
          onClick={() => dispatch(addValuationAsync({
            "request": {
                "excerciseStyle": 0,
                "id":performance.now(),
                "todaysDate":"1998-05-15",
                "settlementDate": "1998-05-17",
                "maturityDate": "1999-05-17",
                "optionType":-1,
                "underlying": 36,
                "strike": 40,
                "dividendYield": 0,
                "riskFreeRate": 0.06,
                "volatility": 0.20
            },
            "response":{},
            "errors":{}
        })).then(d => console.log(d.payload))}
        >
          Evaluate European
        </button>
        <button
          className={styles.asyncButton}
          onClick={() => dispatch(addValuationAsync({
            "request": {
                "excerciseStyle": 1,
                "id":performance.now(),
                "todaysDate":"1998-05-15",
                "settlementDate": "1998-05-17",
                "maturityDate": "1999-05-17",
                "optionType":-1,
                "underlying": 36,
                "strike": 40,
                "dividendYield": 0,
                "riskFreeRate": 0.06,
                "volatility": 0.20
            },
            "response":{},
            "errors":{}
        })).then(d => console.log(d))}
        >
          Evaluate American
        </button>
        <button
          className={styles.button}
          onClick={() => dispatch(addValuationAsync({
            "request": {
                "excerciseStyle": 2,
                "id":performance.now(),
                "todaysDate":"1998-05-15",
                "settlementDate": "1998-05-17",
                "maturityDate": "1999-05-17",
                "optionType":-1,
                "underlying": 36,
                "strike": 40,
                "dividendYield": 0,
                "riskFreeRate": 0.06,
                "volatility": 0.20
            },
            "response":{},
            "errors":{}
        })).then(d => console.log(d))}
        >
          Evaluate Bermudan
        </button>
      </div>
      {message && <p role="alert">{message}</p>}
      {Object.values(option.valuations)
        .sort((a, b) => b.request.id - a.request.id)
        .map(valuation => <Valuation key={valuation.request.id} {...valuation} />)}
    </div>
  );
}
