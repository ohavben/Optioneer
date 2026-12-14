import { optionValuation } from './workerManager';

export type Request = Omit<optionValuation['request'], 'id'>;

// What the visitor typed, as typed.
export interface Form {
  optionType: 'put' | 'call',
  exercise: 'European' | 'American' | 'Bermudan',
  underlying: string,
  strike: string,
  volatility: string,         // volatility, rate and dividend yield are typed in per cent
  riskFreeRate: string,
  dividendYield: string,
  settlementDate: string,     // dates as the date field gives them: 1998-05-17, or nothing
  maturityDate: string,
}

export type Errors = { [field in keyof Form]?: string };

// The option of QuantLib's own example program, Examples/EquityOption/EquityOption.cpp
export const example: Form = {
  optionType: 'put',
  exercise: 'American',
  underlying: '36',
  strike: '40',
  volatility: '20',
  riskFreeRate: '6',
  dividendYield: '0',
  settlementDate: '1998-05-17',
  maturityDate: '1999-05-17',
};

const styles = { European: 0, American: 1, Bermudan: 2 } as const;

// Either the request for the module, or a sentence for each field that stands in its way.
export function check(form: Form): { errors: Errors, request?: Request } {
  const errors: Errors = {};
  const underlying = number(form.underlying), strike = number(form.strike), volatility = number(form.volatility);
  const riskFreeRate = number(form.riskFreeRate), dividendYield = number(form.dividendYield);

  if (!(underlying > 0)) errors.underlying = 'Write a price above 0, such as 36 or 36.5.';
  if (!(strike > 0)) errors.strike = 'Write a price above 0, such as 40.';
  if (!(volatility > 0)) errors.volatility = 'Write a number above 0; 20 means 20 %.';
  if (isNaN(riskFreeRate)) errors.riskFreeRate = 'Write a number; 6 means 6 %. It may be below 0.';
  if (!(dividendYield >= 0)) errors.dividendYield = 'Write 0 or more; 2 means 2 %.';

  // QuantLib's calendar goes from 1901 to 2199; the settlement leaves room for the trade date and for a year.
  const { settlementDate } = form, maturityDate = maturity(form);
  if (!isDate(settlementDate, 1902, 2198)) errors.settlementDate = 'Choose a date between 1902 and 2198.';
  if (!isDate(maturityDate, 1902, 2199)) errors.maturityDate = 'Choose a date, at the latest in 2199.';
  else if (!errors.settlementDate && maturityDate <= settlementDate) errors.maturityDate = 'Choose a date after the settlement.';

  if (Object.keys(errors).length) return { errors };
  return { errors, request: {
    excerciseStyle: styles[form.exercise],
    optionType: form.optionType === 'call' ? 1 : -1,
    underlying,
    strike,
    volatility: volatility / 100,
    riskFreeRate: riskFreeRate / 100,
    dividendYield: dividendYield / 100,
    todaysDate: addDays(settlementDate, -2),        // two days before the settlement, as in the example
    settlementDate,
    maturityDate,
  } };
}

// The module gives a Bermudan option four exercise dates of its own, 3, 6, 9 and 12 months after the settlement,
// and does not look at the maturity of the request. So the maturity is the last of them, whatever the form holds.
export const bermudanDates = (settlementDate: string) => [3, 6, 9, 12].map(months => addMonths(settlementDate, months));

const maturity = (form: Form) => form.exercise === 'Bermudan' ? bermudanDates(form.settlementDate)[3] : form.maturityDate;

// "36", "36.5" and "36,5" are numbers. "1,000" is not: it may mean 1000 or 1.
function number(text: string): number {
  const typed = text.trim();
  if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(typed) || /^[+-]?[1-9]\d*,\d{3}$/.test(typed)) return NaN;
  return Number(typed.replace(',', '.'));
}

const iso = (date: Date) => isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
const date = (text: string) => new Date(`${text}T00:00:00Z`);

function isDate(text: string, firstYear: number, lastYear: number) {
  return /^\d{4}-\d\d-\d\d$/.test(text) && iso(date(text)) === text && +text.slice(0, 4) >= firstYear && +text.slice(0, 4) <= lastYear;
}

function addDays(text: string, days: number): string {
  const d = date(text);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

// As QuantLib adds months: the 31st becomes the last day of a shorter month.
function addMonths(text: string, months: number): string {
  const d = date(text), day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return iso(d);
}
