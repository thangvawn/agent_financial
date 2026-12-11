import { runDeterministicBacktest } from '../utils/quantaBacktestSimulator.js'
import { parseQuantaParams } from '../utils/quantaParamParser.js'

let series
self.onmessage = ({ data: { code, bars, options } }) => {
  if (bars) series = bars
  try {
    const { bars: _bars, ohlc: _ohlc, ...result } = runDeterministicBacktest(code, parseQuantaParams(code), series, options)
    self.postMessage({ result })
  } catch (reason) {
    self.postMessage({ error: reason.message })
  }
}
