import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

export type RunScanResult = {
  gathered: number
  new: number
}

export type ValidateKeysResult = {
  apify: boolean | null
  bynara: boolean | null
  actors: Record<string, string>
  errors: Record<string, string>
}

export type ParseCvResult = {
  ok: boolean
  chars: number
  storagePath: string
  structured: Record<string, unknown>
}

export type AiTextResult = {
  text: string
}

export type AiChatResult = {
  reply: string
}

export type TelegramTestResult = {
  ok: boolean
  info: string
}

export type CloudinaryUploadSignature = {
  cloudName: string
  apiKey: string
  timestamp: number
  folder: string
  publicId: string
  signature: string
  resourceType: 'raw'
}

const runScanNowCallable = httpsCallable<Record<string, never>, RunScanResult>(
  functions,
  'run_scan_now',
)

const validateKeysCallable = httpsCallable<
  { which: string[] },
  ValidateKeysResult
>(functions, 'validate_keys')

const parseCvCallable = httpsCallable<Record<string, never>, ParseCvResult>(
  functions,
  'parse_cv',
)

const signCloudinaryUploadCallable = httpsCallable<
  { fileName: string },
  CloudinaryUploadSignature
>(functions, 'sign_cloudinary_upload')

const coverLetterCallable = httpsCallable<{ jobId: string }, AiTextResult>(
  functions,
  'ai_cover_letter',
)

const interviewPrepCallable = httpsCallable<{ jobId: string }, AiTextResult>(
  functions,
  'ai_interview_prep',
)

const aiChatCallable = httpsCallable<
  { jobId: string; message: string },
  AiChatResult
>(functions, 'ai_chat')

const sendTestTelegramCallable = httpsCallable<
  Record<string, never>,
  TelegramTestResult
>(functions, 'send_test_telegram')

export async function runScanNow() {
  const result = await runScanNowCallable({})
  return result.data
}

export async function validateKeys(which: string[]) {
  const result = await validateKeysCallable({ which })
  return result.data
}

export async function parseCv() {
  const result = await parseCvCallable({})
  return result.data
}

export async function signCloudinaryUpload(fileName: string) {
  const result = await signCloudinaryUploadCallable({ fileName })
  return result.data
}

export async function generateCoverLetter(jobId: string) {
  const result = await coverLetterCallable({ jobId })
  return result.data
}

export async function generateInterviewPrep(jobId: string) {
  const result = await interviewPrepCallable({ jobId })
  return result.data
}

export async function sendAiChat(jobId: string, message: string) {
  const result = await aiChatCallable({ jobId, message })
  return result.data
}

export async function sendTestTelegram() {
  const result = await sendTestTelegramCallable({})
  return result.data
}
