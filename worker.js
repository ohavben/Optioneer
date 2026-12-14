import optioneer from './optioneer.js';

// One request in, one answer out, both as JSON text; the answer carries the id of its request.
// What goes wrong is answered too, as a sentence in "errors": QuantLib refused the inputs, or the module did not load.

loadPricer(optioneer, 'calculateOption')

function loadPricer(module, callback){
    const loading = module()
    loading.catch(e => console.log("error: could not load pricer: ", e))

    // The glue code in optioneer.js has just set an onmessage of its own; this one takes its place.
    self.onmessage = ({ data }) => loading
        .then(m => calculate(m, callback, data),
              () => withError(data, 'The pricing module did not load. Check the connection and reload the page.'))
        .then(answer => self.postMessage(answer))
}

function calculate(m, callback, data){
    try { return m[callback](data) }
    catch (thrown) { return withError(data, `QuantLib refused these inputs: ${reason(m, thrown)}.`) }
}

function withError(data, message){
    return JSON.stringify({ ...JSON.parse(data), errors: { message } })
}

// A C++ exception arrives here as a bare number: the address of the exception object. Its text is what its what()
// returns, the third entry of its virtual table. m.asm.D is the function table; the letter is this build's name for it.
function reason(m, thrown){
    if (typeof thrown !== 'number') return thrown.message
    const virtualTable = m.HEAPU32[thrown >> 2]
    const text = m.asm.D.get(m.HEAPU32[(virtualTable + 8) >> 2])(thrown)
    return new TextDecoder().decode(m.HEAPU8.subarray(text, m.HEAPU8.indexOf(0, text)))
}
