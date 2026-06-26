import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, FileText, Loader2, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { extractCvText } from '../../lib/cvParser'
import {
  saveCvMetadata,
  saveCvParsedText,
  type CloudinaryCvMetadata,
} from '../../lib/queries'

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024

export function CVSettings() {
  const { profile, user } = useAuth()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [message, setMessage] = useState('')

  const cv = profile?.cv ?? {}
  const parsedText = String(cv.parsedText ?? '')
  const structured = cv.structured ?? {}
  const structuredPreview = JSON.stringify(structured, null, 2)

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!user || !selectedFile) {
        throw new Error('Choose a CV file first.')
      }
      if (selectedFile.size > MAX_UPLOAD_SIZE) {
        throw new Error('CV must be under 10 MB.')
      }

      const [cloudinary, parsedTextResult] = await Promise.all([
        uploadToCloudinary(selectedFile),
        extractCvText(selectedFile),
      ])
      await saveCvMetadata(
        user.uid,
        selectedFile.name,
        cloudinary,
        parsedTextResult,
      )
      setMessage(`CV parsed: ${parsedTextResult.length} characters extracted.`)
      return { chars: parsedTextResult.length }
    },
  })

  const parseMutation = useMutation({
    mutationFn: async () => {
      if (!user || !selectedFile) {
        throw new Error('Choose the CV file again to parse it in the browser.')
      }
      const parsedTextResult = await extractCvText(selectedFile)
      await saveCvParsedText(user.uid, parsedTextResult)
      setMessage(`CV parsed: ${parsedTextResult.length} characters extracted.`)
      return { chars: parsedTextResult.length }
    },
  })

  const busy = uploadMutation.isPending || parseMutation.isPending
  const error = uploadMutation.error || parseMutation.error

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-sm font-semibold text-teal-700">CV</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal">
              Resume profile
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Upload the CV that AI should use when helping with jobs.
            </p>
          </div>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            to="/"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
        </header>

        <section className="grid gap-4 border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100">
              <FileText className="h-4 w-4" aria-hidden="true" />
              Choose CV
              <input
                className="sr-only"
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
            <button
              className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              disabled={busy || !selectedFile}
              onClick={() => uploadMutation.mutate()}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              Upload and parse
            </button>
            <button
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              disabled={busy || !selectedFile}
              onClick={() => parseMutation.mutate()}
            >
              {parseMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              Re-parse
            </button>
          </div>

          <div className="grid gap-1 text-sm text-slate-600">
            <p>
              Current file:{' '}
              <span className="font-semibold text-slate-900">
                {cv.fileName || selectedFile?.name || 'No CV uploaded'}
              </span>
            </p>
            <p>
              Storage:{' '}
              <span className="font-semibold text-slate-900">
                {cv.provider === 'cloudinary' || !cv.provider
                  ? 'Cloudinary'
                  : 'Firebase Storage'}
              </span>
            </p>
            {message ? <p className="font-semibold text-teal-700">{message}</p> : null}
            {error ? (
              <p className="font-semibold text-red-700">{error.message}</p>
            ) : null}
          </div>
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-2">
          <article className="border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold tracking-normal">
              Parsed text
            </h2>
            <pre className="mt-3 max-h-[34rem] overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
              {parsedText || 'No parsed CV text yet.'}
            </pre>
          </article>
          <article className="border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold tracking-normal">
              Structured data
            </h2>
            <pre className="mt-3 max-h-[34rem] overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
              {structuredPreview === '{}' ? 'No structured data yet.' : structuredPreview}
            </pre>
          </article>
        </section>
      </section>
    </main>
  )
}

async function uploadToCloudinary(file: File): Promise<CloudinaryCvMetadata> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary upload preset is not configured.')
  }

  const form = new FormData()
  form.append('file', file)
  form.append('upload_preset', uploadPreset)

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
    {
      method: 'POST',
      body: form,
    },
  )
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error?.message || 'Cloudinary upload failed.')
  }

  return {
    assetId: data.asset_id,
    publicId: data.public_id,
    secureUrl: data.secure_url,
    resourceType: data.resource_type,
    format: data.format,
    bytes: data.bytes,
  }
}
