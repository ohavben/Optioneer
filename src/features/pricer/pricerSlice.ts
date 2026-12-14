import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { AppThunk, RootState } from '../../app/store'
import workerManager , { newId, optionValuation  } from './workerManager'
import { mainNumber } from './answer'
import { Request } from './validation'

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
  reducers: {},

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
      })
      .addCase(addValuationAsync.rejected, (state, action) => {
        if (action.meta.arg.request.id !== state.latest) return
        state.status = 'failed';
        state.shown = 0;
        state.message = action.error.message ?? '';
      })
  },
});

export const price = (request: Request): AppThunk => dispatch => {
  dispatch(addValuationAsync({ request: { ...request, id: newId() }, response: {}, errors: {} }));
};

export const selectOption = (state: RootState) => state.option;
export const selectValuation = (state: RootState): optionValuation | undefined => state.option.value.valuations[state.option.shown];

export default optionSlice.reducer;
