import React, { KeyboardEvent, PointerEvent, useLayoutEffect, useRef, useState } from 'react';
import { decimals } from './answer';
import { multiples, roundStep } from './curve';
import { CurvePoint } from './pricerSlice';
import { Request } from './validation';
import styles from './ValueChart.module.css';

const height = 264, top = 10, bottom = 44;

// The value of the option against the price of the underlying, drawn by hand in SVG. The points come from the module;
// the line of today grows from the left while they arrive.
export function ValueChart({ points, request, message }: { points: CurvePoint[], request: Request, message: string }) {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(480), [at, setAt] = useState<number | null>(null);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const first = points[0], last = points[points.length - 1], here = points.findIndex(point => point.underlying === request.underlying);
  const ready = first?.today !== undefined && last?.today !== undefined;        // the two ends set the scale
  const highest = ready ? Math.max(first.today!, last.today!, first.atExpiry!, last.atExpiry!) : 1;

  const yStep = roundStep(highest, 5), yTicks = multiples(yStep, 0, highest * 1.02), places = Math.max(0, -Math.floor(Math.log10(yStep)));
  const left = 14 + 7.5 * Math.max(...yTicks.map(tick => tick.toFixed(places).length)), right = Math.max(14, 4 * `${Math.round(last?.underlying ?? 0)}`.length);
  const xTicks = ready ? multiples(roundStep(last.underlying - first.underlying, width / (45 + 8 * `${Math.round(last.underlying)}`.length)), first.underlying, last.underlying) : [];
  const x = (price: number) => left + (price - first.underlying) / (last.underlying - first.underlying) * (width - left - right);
  const y = (value: number) => top + (1 - value / (highest * 1.04)) * (height - top - bottom);

  // Each line goes as far as its values have arrived. At expiry: straight from point to point, the corner is the
  // strike. Today: a cubic curve with the slope that the module gives at each point, its delta.
  const arrived = (name: 'today' | 'atExpiry') => {
    const end = points.findIndex(point => point[name] === undefined);
    return end < 0 ? points : points.slice(0, end);
  };
  const place = (price: number, value: number) => `${x(price).toFixed(1)},${y(value).toFixed(1)}`;
  const expiry = arrived('atExpiry').map((point, i) => `${i ? 'L' : 'M'}${place(point.underlying, point.atExpiry!)}`).join('');
  const today = arrived('today').map((point, i, all) => {
    const end = place(point.underlying, point.today!), before = all[i - 1];
    if (!before) return `M${end}`;
    if (before.delta === undefined || point.delta === undefined) return `L${end}`;
    const third = (point.underlying - before.underlying) / 3;
    return `C${place(before.underlying + third, before.today! + third * before.delta)} ${place(point.underlying - third, point.today! - third * point.delta)} ${end}`;
  }).join('');

  // reading the chart: the nearest price under the pointer, or one step for each arrow key; otherwise the price of the form
  const index = Math.min(at ?? here, points.length - 1), read = points[index];
  const digits = decimals([highest], 6), number = (value?: number) => value === undefined ? '…' : value.toFixed(digits);
  function follow(event: PointerEvent) {
    if (!ready) return;
    const px = event.clientX - box.current!.getBoundingClientRect().left;
    setAt(points.reduce((best, point, i) => Math.abs(x(point.underlying) - px) < Math.abs(x(points[best].underlying) - px) ? i : best, 0));
  }
  function step(event: KeyboardEvent) {
    const to = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: points.length - 1 }[event.key];
    if (to === undefined || !ready) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(points.length - 1, to)));
  }

  return (
    <figure className={styles.chart} aria-busy={!message && (!first || points.some(point => point.today === undefined))}>
      <figcaption>Value of the option against the price of the underlying</figcaption>
      <p className={styles.legend}>
        <span>underlying at {read?.underlying ?? request.underlying}</span>
        <span><i className={styles.keyToday} />today <b>{number(read?.today)}</b></span>
        <span><i className={styles.keyExpiry} />at expiry <b>{number(read?.atExpiry)}</b></span>
      </p>
      <div ref={box} className={styles.plot} tabIndex={0} role="slider" aria-label="Price of the underlying at which to read the chart"
        aria-valuemin={first?.underlying} aria-valuemax={last?.underlying} aria-valuenow={read?.underlying}
        aria-valuetext={read && `${read.underlying}: today ${number(read.today)}, at expiry ${number(read.atExpiry)}`}
        onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setAt(null)} onKeyDown={step} onBlur={() => setAt(null)}>
        <svg width={width} height={height} aria-hidden="true">
          {ready && <>
            {yTicks.map(tick => <g key={tick}>
              <line className={tick ? styles.grid : styles.axis} x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} />
              <text x={left - 8} y={y(tick)} dy="0.35em" textAnchor="end">{tick.toFixed(places)}</text>
            </g>)}
            {xTicks.map(tick => <text key={tick} x={x(tick)} y={height - bottom + 18} textAnchor="middle">{tick}</text>)}
            <text x={(left + width - right) / 2} y={height - 6} textAnchor="middle">price of the underlying</text>
            {read && <line className={styles.reader} x1={x(read.underlying)} x2={x(read.underlying)} y1={top} y2={height - bottom} />}
            <path className={styles.expiry} d={expiry} />
            <path className={styles.today} d={today} />
            {read?.atExpiry !== undefined && at !== null && <circle className={styles.dotExpiry} cx={x(read.underlying)} cy={y(read.atExpiry)} r={4} />}
            {read?.today !== undefined && <circle className={styles.dotToday} cx={x(read.underlying)} cy={y(read.today)} r={5} />}
          </>}
        </svg>
      </div>
      {message && <p role="alert" className={styles.message}>The chart is not complete. {message}</p>}
      <details>
        <summary>The numbers of the chart</summary>
        <table>
          <thead><tr><th scope="col">Underlying</th><th scope="col">Today</th><th scope="col">At expiry</th></tr></thead>
          <tbody>{points.map(point => (
            <tr key={point.underlying}><th scope="row">{point.underlying}</th><td>{number(point.today)}</td><td>{number(point.atExpiry)}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </figure>
  );
}
