# Optioneer

Optioneer prices options in the browser. The numbers come from [QuantLib](https://www.quantlib.org/), the C++ library for quantitative finance, which I compiled to WebAssembly with [Emscripten](https://emscripten.org/). The page is React, TypeScript and Redux Toolkit.

Live (after publication): https://ohavben.github.io/Optioneer/

![The page with the example it opens with: the form, the price of an American put with its Greeks, the same price by eight methods, and the chart of its value](docs/optioneer.png)

Type in an option: European, American or Bermudan. The page shows its price with delta, gamma and theta, and a chart of its value against the price of the underlying, today and at expiry; for an American or a Bermudan option also the same price by seven binomial trees. It opens with the option of QuantLib's own example program, [EquityOption](https://github.com/lballabio/QuantLib/blob/QuantLib-v1.22/Examples/EquityOption/EquityOption.cpp), and gives the prices which that program prints:

| | European | American | Bermudan |
|---|---|---|---|
| QuantLib's program | 3.844308 | 4.486113 | 4.360765 |
| this page | 3.844308 | 4.486113 | 4.360765 |

## Why the pricing runs in the browser

QuantLib is a C++ library, so a page like this one would normally call a server that runs it. Here there is no server: the page is a folder of static files, and the option you price does not leave your machine. The pricing runs in a web worker, so the page keeps responding while the trees are computed.

## How the parts fit

    OptionForm.tsx          the inputs; validation.ts checks them before anything is sent
      → pricerSlice.ts      Redux Toolkit: a thunk for the price, and after it the points of the chart
      → workerManager.tsx   a Promise for each request, found again by its id; it gives up after 20 seconds
      → worker.js           a module worker: JSON in, JSON out; a refusal of QuantLib comes back as a sentence
      → optioneer.wasm      QuantLib, and my C++ function calculateOption, modelled on EquityOption
    Result.tsx, ValueChart.tsx      the price, the methods, and the chart, drawn by hand in SVG

The worker and the module are in `public/`, the rest in `src/features/pricer/`.

## What to know about the module

- The exact source of `optioneer.wasm` is not in this repository. The nearest is `options.cpp` in [options-pricing-wasm](https://github.com/ohavben/options-pricing-wasm). `src/quantlib/` and the `Dockerfile` (based on [CaptorAB's quantlib-wasm](https://github.com/CaptorAB/quantlib-wasm)) are the first attempt, from January 2022: bonds, swaps, and a draft of the options that does not compile.
- It takes the volatility from a field called `optionPrice`. Finding the volatility behind a market price is not written yet.
- It gives a Bermudan option four exercise dates, 3, 6, 9 and 12 months after the settlement, whatever maturity is asked for.

## Run it

    npm ci --ignore-scripts
    npm start            # http://localhost:3000
    CI=true npm test     # endToEnd.spec.ts runs the shipped worker and module in Node
    npm run build        # static files in build/, which work under any path

Checked with Node 18.

## Who made what

The WebAssembly build of QuantLib, the worker bridge and the Redux path are mine, from 2022 and 2023. The form, the chart, the error messages, the tests and the clean-up were made in December 2026 with a Claude Code agent that I direct.

The module contains QuantLib and JSON for Modern C++; their licences are in `public/`.
