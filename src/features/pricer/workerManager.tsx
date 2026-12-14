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
    "errors":{}
  }

interface Subscription {
    id:number;
    resolve: (value: optionValuation | PromiseLike<optionValuation>) => void;
    reject:  (reason?: any) => void;
}

// The compiled module takes the volatility from a field that it calls "optionPrice"
// (options-pricing-wasm, options.cpp: Volatility impliedVolatility(oP.optionPrice)).
// It is handed over under that name here, and gets its own name back in the answer.
// For a Bermudan option the module files the Tian tree under "Heston-semi-analytic"
// (options.cpp, calcuateBermudanOption): that is put right in the answer, too.
function toModule({ request: { volatility, ...request }, ...rest }: optionValuation): string {
    return JSON.stringify({ ...rest, request: { ...request, optionPrice: volatility } })
}

function fromModule(data: string): optionValuation {
    const { request: { optionPrice, ...request }, response, ...rest } = JSON.parse(data);
    if (request.excerciseStyle === 2) {
        for (const byMethod of Object.values<{ [method: string]: number }>(response)) {
            byMethod["Binomial-Tian"] = byMethod["Heston-semi-analytic"];
            delete byMethod["Heston-semi-analytic"];
        }
    }
    return { ...rest, response, request: { ...request, volatility: optionPrice } }
}

export default function pricer (url:string){

    console.log('Slice worker')

    let subs = new Map(), pricer = new Worker(`${url}`, { type: 'module' });

    pricer.onmessage = workerListener;

    pricer.onerror = (e => console.log("ERROR in worker: ", e))

    function workerListener(event: { data: string }){
        
        let { data } =  event;
        let calculationResponse:optionValuation = fromModule(data);
        let key = calculationResponse.request.id;
        console.log('response id: ', key)
        let response = subs.get(key)

        if (!response) {
            console.log(`no subscription found for key ${key}`)
            return
        }
        response.resolve(calculationResponse)
        subs.delete(key)
        return 
    }

    function publish(sub:Subscription, data:optionValuation){
        if (data.request.id){
            subs.set(data.request.id, sub)
            return pricer.postMessage(toModule(data))
        } else {
            return sub.reject('no id sent')
        } 
    }

    function subscribe (data: optionValuation):Promise<optionValuation> {
        console.log('request id: ', data.request.id)
        return new Promise((resolve, reject) => {
            return (data.request.id)
            ?publish({
                id: data.request.id,
                resolve: resolve,
                reject: reject,
            }, data )

            :reject('no id received');
        });
    }

    return { analyze: async (data:optionValuation) => await subscribe(data) }
}