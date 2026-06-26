import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

export type RunScanResult = {
  gathered: number
  new: number
}

const runScanNowCallable = httpsCallable<Record<string, never>, RunScanResult>(
  functions,
  'run_scan_now',
)

export async function runScanNow() {
  const result = await runScanNowCallable({})
  return result.data
}
