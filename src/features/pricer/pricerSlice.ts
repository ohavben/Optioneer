import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { RootState } from '../../app/store'
import workerManager , { optionValuation  } from './workerManager'

export interface optionState {
  value: {
    "valuations":{
      [key: number]:optionValuation,
    }
  },
  status: 'idle' | 'loading' | 'failed',
}

const pricer = workerManager('worker.js')

const initialState: optionState = {
  value: {
    "valuations":{},
  },
  status: 'idle'
}

export const addValuationAsync = createAsyncThunk(
  'pricer/addValuation',
  async (data: optionValuation) => {
    const response = await pricer.analyze(data);
    return response;
  }
);

export const optionSlice = createSlice({
  name: 'option',
  initialState,
  reducers: {},

  extraReducers: (builder) => {
    builder
      .addCase(addValuationAsync.pending, (state) => { state.status = 'loading' })
      .addCase(addValuationAsync.fulfilled, (state, action) => {
        state.status = 'idle';
        state["value"]["valuations"][`${action.payload.request.id as number}`] = action.payload
      })
      .addCase(addValuationAsync.rejected, (state) => { state.status = 'failed' })
  },
});

export const selectOption = (state: RootState) => state.option.value;

export default optionSlice.reducer;
