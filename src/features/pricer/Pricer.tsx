import React, { useEffect, useRef, useState } from 'react';

import { useAppDispatch } from '../../app/hooks';
import { OptionForm } from './OptionForm';
import { price } from './pricerSlice';
import { Result } from './Result';
import { check, example } from './validation';
import styles from './Pricer.module.css';

export function Pricer() {
  const dispatch = useAppDispatch(), result = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState(example), [errors, setErrors] = useState(check(example).errors);
  const [priced, setPriced] = useState(example);          // the inputs of the last request

  // The page opens with the example priced.
  useEffect(() => { dispatch(price(check(example).request!)) }, [dispatch]);

  function submit() {
    const { errors, request } = check(form);
    setErrors(errors);
    if (!request) return false;
    setPriced(form);
    dispatch(price(request));
    // on a phone the result is below the form
    if (result.current!.getBoundingClientRect().top > window.innerHeight * 0.7) result.current!.scrollIntoView();
    return true;
  }

  return (
    <div className={styles.columns}>
      <OptionForm form={form} errors={errors} changed={JSON.stringify(form) !== JSON.stringify(priced)} onSubmit={submit}
        onChange={next => {
          setForm(next);
          // a sentence goes away as soon as its field is right; a new one comes only with the button
          const now = check(next).errors;
          setErrors(before => Object.fromEntries(Object.entries(now).filter(([field]) => field in before)));
        }} />
      <div ref={result} className={styles.result}><Result /></div>
    </div>
  );
}
