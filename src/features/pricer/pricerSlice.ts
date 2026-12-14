import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { AppThunk, RootState } from '../../app/store'
import workerManager , { newId, optionValuation  } from './workerManager'
import { mainNumber } from './answer'
import { underlyings } from './curve'
import { Request } from './validation'

// One price of the underlying on the chart. What is missing has not been computed yet.
export interface CurvePoint {
  underlying: number,
  today?: number,
  delta?: number,           // the slope of the line of today
  atExpiry?: number,
}

export interface optionState {
  value: {
    "valuations":{
      [key: number]:optionValuation,
    }
  },
  latest: number,           // the id of the last request
  shown: number,            // the id of the valuation on the page: the one before, until the answer is here
  status: 'idle' | 'loading' | 'failed',
  message: string,          // why the last request failed
  curve: CurvePoint[],
  curveMessage: string,     // why the curve stopped
}

const pricer = workerManager('worker.js')

const initialState: optionState = {
  value: {
    "valuations":{},
  },
  latest: 0,
  shown: 0,
  status: 'idle',
  message: '',
  curve: [],
  curveMessage: '',
}

export const addValuationAsync = createAsyncThunk(
  'pricer/addValuation',
  async (data: optionValuation) => {
    const response = await pricer.analyze(data);
    if (mainNumber(response, 'NPV') === null) throw new Error('QuantLib returned no number for these inputs.');
    return response;
  }
);

export const optionSlice = createSlice({
  name: 'option',
  initialState,
  reducers: {
    startCurve: (state, action: PayloadAction<number[]>) => {
      state.curve = action.payload.map(underlying => ({ underlying }));
    },
    addCurveValues: (state, action: PayloadAction<{ index: number, values: Partial<CurvePoint> }>) => {
      Object.assign(state.curve[action.payload.index], action.payload.values);
    },
    stopCurve: (state, action: PayloadAction<string>) => { state.curveMessage = action.payload },
  },

  extraReducers: (builder) => {
    builder
      .addCase(addValuationAsync.pending, (state, action) => {
        state.latest = action.meta.arg.request.id;
        state.status = 'loading';
        state.message = '';
      })
      .addCase(addValuationAsync.fulfilled, (state, action) => {
        state["value"]["valuations"][action.payload.request.id] = action.payload
        if (action.payload.request.id !== state.latest) return
        state.status = 'idle';
        state.shown = state.latest;
        state.curve = [];
        state.curveMessage = '';
      })
      .addCase(addValuationAsync.rejected, (state, action) => {
        if (action.meta.arg.request.id !== state.latest) return
        state.status = 'failed';
        state.shown = 0;
        state.message = action.error.message ?? '';
      })
  },
});

const { startCurve, addCurveValues, stopCurve } = optionSlice.actions;

// The price, and then the chart: the same option at other prices of the underlying, one request after the other, so
// that the worker is free for the next price as soon as the visitor asks for one.
export const price = (request: Request): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const id = newId(), valuation: optionValuation = { request: { ...request, id }, response: {}, errors: {} };
  const answer = await dispatch(addValuationAsync(valuation));
  if (!addValuationAsync.fulfilled.match(answer)) return

  const prices = underlyings(request), last = prices.length - 1;
  dispatch(startCurve(prices));
  // At expiry: the European formula with no time left. Today: the two ends first, they set the scale of the chart.
  const atExpiry = { ...request, excerciseStyle: 0 as const, maturityDate: request.settlementDate };
  const order = [0, last, ...prices.map((_, index) => index).slice(1, last)];
  try {
    for (const line of [atExpiry, request]) for (const index of order) {
      if (getState().option.latest !== id) return       // another price has been asked for
      const point = await pricer.analyze({ ...valuation, request: { ...line, underlying: prices[index], id: newId() } });
      const value = mainNumber(point, 'NPV'), delta = mainNumber(point, 'delta') ?? undefined;
      if (value === null) throw new Error('QuantLib returned no number for one of its prices.');
      if (getState().option.latest !== id) return
      dispatch(addCurveValues({ index, values: line === request ? { today: value, delta } : { atExpiry: value } }));
    }
  } catch (error) {
    if (getState().option.latest === id) dispatch(stopCurve((error as Error).message));
  }
};

export const selectOption = (state: RootState) => state.option;
export const selectValuation = (state: RootState): optionValuation | undefined => state.option.value.valuations[state.option.shown];

export default optionSlice.reducer;
