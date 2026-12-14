import React, { FormEvent, useRef } from 'react';
import { Errors, Form } from './validation';
import styles from './OptionForm.module.css';

interface Props {
  form: Form,
  errors: Errors,
  changed: boolean,                       // the result on the page belongs to other inputs
  onChange: (form: Form) => void,
  onSubmit: () => boolean,                // false: something in the form must be corrected first
}

export function OptionForm({ form, errors, changed, onChange, onSubmit }: Props) {
  const element = useRef<HTMLFormElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    // after the sentences are drawn: go to the first field that has one
    if (!onSubmit()) setTimeout(() => element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }

  const choice = <Name extends 'optionType' | 'exercise'>(name: Name, legend: string, options: Form[Name][]) => (
    <fieldset className={styles.choice}>
      <legend>{legend}</legend>
      {options.map(option => (
        <label key={option}>
          <input type="radio" name={name} value={option} checked={form[name] === option}
            onChange={() => onChange({ ...form, [name]: option })} />
          <span>{option[0].toUpperCase() + option.slice(1)}</span>
        </label>
      ))}
    </fieldset>
  );

  const field = (name: Exclude<keyof Form, 'optionType' | 'exercise'>, label: string, unit?: string) => {
    const isDate = name === 'settlementDate' || name === 'maturityDate';
    return (
      <div className={`${styles.field} ${styles[name] ?? ''}`}>
        <label htmlFor={name}>{label}{unit && <span className={styles.unit}>, {unit}</span>}</label>
        <input id={name} name={name} type={isDate ? 'date' : 'text'} autoComplete="off" value={form[name]}
          inputMode={isDate || name === 'riskFreeRate' ? undefined : 'decimal'}     // the decimal keypad of a phone has no minus
          aria-invalid={!!errors[name]} aria-describedby={errors[name] && `${name}-error`}
          onChange={event => onChange({ ...form, [name]: event.target.value })} />
        {errors[name] && <p id={`${name}-error`} className={styles.error}>{errors[name]}</p>}
      </div>
    );
  };

  return (
    <form ref={element} className={styles.form} noValidate onSubmit={submit} aria-label="The option">
      {choice('optionType', 'Option', ['put', 'call'])}
      {choice('exercise', 'Exercise', ['European', 'American', 'Bermudan'])}
      {field('underlying', 'Underlying price')}
      {field('strike', 'Strike')}
      {field('volatility', 'Volatility', '%')}
      {field('riskFreeRate', 'Risk-free rate', '%')}
      {field('dividendYield', 'Dividend yield', '%')}
      {field('settlementDate', 'Settlement')}
      {form.exercise !== 'Bermudan' ? field('maturityDate', 'Maturity') : (
        <p className={styles.dates}><b>Exercise dates</b>3, 6, 9 and 12 months after the settlement; the module fixes them.</p>
      )}
      <div className={styles.send}>
        <button type="submit">Price</button>
        <span role="status">{changed && 'The inputs have changed since this price.'}</span>
      </div>
    </form>
  );
}
