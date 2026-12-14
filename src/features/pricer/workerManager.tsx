export interface optionValuation {
    "request": {
      "excerciseStyle": 0 | 1 | 2,    // European, American, Bermudan; spelt as the compiled module reads it
      "id":number,
      "todaysDate":string,
      "settlementDate": string,
      "maturityDate": string,
      "optionType": 1 | -1,
      "underlying": number,
      "strike": number,
      "dividendYield": number,
      "riskFreeRate": number,
      "volatility": number
    },
    "response":{},
    "errors":{ message?: string }
  }

interface Subscription {
    id:number;
    resolve: (value: optionValuation | PromiseLike<optionValuation>) => void;
    reject:  (reason?: any) => void;
    timer?:  ReturnType<typeof setTimeout>;
}

let lastId = 0;
export const newId = () => ++lastId;

// The compiled module takes the volatility from a field that it calls "optionPrice"
// (options-pricing-wasm, options.cpp: Volatility impliedVolatility(oP.optionPrice)).
// It is handed over under that name here, and gets its own name back in the answer.
// For a Bermudan option the module files the Tian tree under "Heston-semi-analytic" (options.cpp,
// calcuateBermudanOption) and writes "Finite-differences" small: both are put right in the answer, too.
function toModule({ request: { volatility, ...request }, ...rest }: optionValuation): string {
    return JSON.stringify({ ...rest, request: { ...request, optionPrice: volatility } })
}

function fromModule(data: string): optionValuation {
    const { request: { optionPrice, ...request }, response, ...rest } = JSON.parse(data);
    if (request.excerciseStyle === 2) {
        for (const byMethod of Object.values<{ [method: string]: number }>(response)) {
            byMethod["Binomial-Tian"] = byMethod["Heston-semi-analytic"];
            byMethod["Finite-Differences"] = byMethod["Finite-differences"];
            delete byMethod["Heston-semi-analytic"];
            delete byMethod["Finite-differences"];
        }
    }
    return { ...rest, response, request: { ...request, volatility: optionPrice } }
}

// Starts the worker and gives each request a Promise, which is found again by the id of the request when the
// answer comes back. A Promise is always settled: by the answer, by an error in it, or after `patience` milliseconds.
export default function pricer (url:string, patience = 20000){

    let subs = new Map<number, Subscription>(), pricer = new Worker(`${url}`, { type: 'module' }), stopped = '';

    pricer.onmessage = workerListener;

    pricer.onerror = () => {
        stopped = 'The pricing worker could not run in this browser. Reload the page, or try a newer browser.';
        subs.forEach(sub => settle(sub, () => sub.reject(new Error(stopped))))
    }

    function settle(sub:Subscription, how:() => void){
        clearTimeout(sub.timer)
        subs.delete(sub.id)
        how()
    }

    function workerListener(event: { data: string }){
        const calculationResponse:optionValuation = fromModule(event.data);
        const sub = subs.get(calculationResponse.request.id), { message } = calculationResponse.errors
        if (!sub) return                        // too late: this request has been given up
        settle(sub, () => message ? sub.reject(new Error(message)) : sub.resolve(calculationResponse))
    }

    function publish(sub:Subscription, data:optionValuation){
        if (stopped) return sub.reject(new Error(stopped))
        sub.timer = setTimeout(() => settle(sub, () => sub.reject(new Error(
            `No answer from the pricing module after ${patience / 1000} seconds. Reload the page and try again.`))), patience)
        subs.set(sub.id, sub)
        pricer.postMessage(toModule(data))
    }

    function subscribe (data: optionValuation):Promise<optionValuation> {
        return new Promise((resolve, reject) => publish({ id: data.request.id, resolve, reject }, data));
    }

    return { analyze: async (data:optionValuation) => await subscribe(data) }
}
