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
  message: string,          // why the last request failed
}

const pricer = workerManager('worker.js')

const initialState: optionState = {
  value: {
    "valuations":{},
  },
  status: 'idle',
  message: '',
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
      .addCase(addValuationAsync.pending, (state) => { state.status = 'loading'; state.message = '' })
      .addCase(addValuationAsync.fulfilled, (state, action) => {
        state.status = 'idle';
        state["value"]["valuations"][`${action.payload.request.id as number}`] = action.payload
      })
      .addCase(addValuationAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.message = action.error.message ?? '';
      })
  },
});

export const selectOption = (state: RootState) => state.option.value;
export const selectMessage = (state: RootState) => state.option.message;

export default optionSlice.reducer;
