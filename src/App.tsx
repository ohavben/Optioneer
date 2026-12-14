import React from 'react';
import { Pricer } from './features/pricer/Pricer';
import './css/App.css';

function App() {
  return (
    <div className="App">
      <header>
        <h1>Optioneer</h1>
        <p>
          Prices an option with <a href="https://www.quantlib.org/">QuantLib</a>, the C++ library for quantitative finance, compiled to
          WebAssembly. The work is done in this page; nothing is sent to a server.
        </p>
      </header>
      <main><Pricer /></main>
      <footer>
        It opens with the option of QuantLib's own example program, EquityOption.{' '}
        <a href="https://github.com/ohavben/Optioneer">Source code</a>. Licences in the pricing module:{' '}
        <a href="QUANTLIB-LICENSE.txt">QuantLib</a>, <a href="JSON-LICENSE.txt">JSON for Modern C++</a>.
      </footer>
    </div>
  );
}

export default App;
