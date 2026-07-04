import { useMutation } from '@tanstack/react-query'
import { FileText, Loader2, ScanSearch, Upload } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import { normalizeProfile } from '../../auth/profile'
import { extractCvText } from '../../lib/cvParser'
import {
  extractCvProfile,
  mergeExtraction,
  type CvExtraction,
} from '../../lib/cvExtract'
import { CvExtractReview } from '../../components/CvExtractReview'
import { DashboardLayout, PageHeader } from '../../components/DashboardLayout'
import {
  applyCvExtraction,
  getSecrets,
  saveCvMetadata,
  saveCvParsedText,
  type CloudinaryCvMetadata,
} from '../../lib/queries'

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024

export function CVSettings() {
  const { profile, user } = useAuth()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [message, setMessage] = useState('')
  const [extraction, setExtraction] = useState<CvExtraction | null>(null)
  const [method, setMethod] = useState<'ai' | 'deterministic'>('deterministic')

  const cv = profile?.cv ?? {}
  const parsedText = String(cv.parsedText ?? '')
  const structured = cv.structured ?? {}
  const structuredPreview = JSON.stringify(structured, null, 2)

  async function detect(text: string) {
    if (!user) {
      return
    }
    const secrets = await getSecrets(user.uid)
    const ai =
      secrets.aiBaseUrl && secrets.aiApiKey
        ? {
            baseUrl: secrets.aiBaseUrl,
            apiKey: secrets.aiApiKey,
            model: String(profile?.ai?.model ?? 'mimo-v2.5-pro-free'),
          }
        : null
    const result = await extractCvProfile(text, ai)
    setExtraction(result.extraction)
    setMethod(result.method)
  }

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
      await detect(parsedTextResult)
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
      await detect(parsedTextResult)
      setMessage(`CV parsed: ${parsedTextResult.length} characters extracted.`)
      return { chars: parsedTextResult.length }
    },
  })

  const detectMutation = useMutation({
    mutationFn: async () => {
      if (!parsedText) {
        throw new Error('Parse a CV first.')
      }
      await detect(parsedText)
    },
  })

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!user || !extraction) {
        throw new Error('Nothing detected to apply yet.')
      }
      const merged = mergeExtraction(normalizeProfile(profile?.profile), extraction)
      await applyCvExtraction(user.uid, merged, { ...extraction, method })
      setMessage('Applied to your profile — the next scan uses it.')
    },
  })

  const busy =
    uploadMutation.isPending || parseMutation.isPending || detectMutation.isPending
  const error =
    uploadMutation.error ||
    parseMutation.error ||
    detectMutation.error ||
    applyMutation.error

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <PageHeader
          title="Resume profile"
          eyebrow="CV"
          description="Upload the CV that AI should use when helping with jobs."
        />

        {/* Upload section */}
        <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up">
          {/* Drag-drop style zone */}
          <div className="rounded-lg border-2 border-dashed border-border/50 bg-muted/10 p-8 text-center transition-colors hover:border-primary/30 hover:bg-muted/20 mb-5">
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {selectedFile?.name || 'Choose a CV file'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  PDF, DOCX, TXT, or MD — up to 10MB
                </p>
              </div>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]">
                Browse files
                <input
                  className="sr-only"
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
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
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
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
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              disabled={busy || !parsedText}
              onClick={() => detectMutation.mutate()}
            >
              {detectMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
              )}
              Detect profile
            </button>
          </div>

          {/* Status */}
          <div className="mt-4 grid gap-1.5 text-sm text-muted-foreground">
            <p>
              Current file:{' '}
              <span className="font-medium text-foreground">
                {cv.fileName || selectedFile?.name || 'No CV uploaded'}
              </span>
            </p>
            <p>
              Storage:{' '}
              <span className="font-medium text-foreground">
                {cv.provider === 'cloudinary' || !cv.provider
                  ? 'Cloudinary'
                  : 'Firebase Storage'}
              </span>
            </p>
            {message ? <p className="font-medium text-secondary">{message}</p> : null}
            {error ? (
              <p className="font-medium text-destructive">{error.message}</p>
            ) : null}
          </div>
        </section>

        {extraction ? (
          <div className="mt-6">
            <CvExtractReview
              applying={applyMutation.isPending}
              extraction={extraction}
              method={method}
              onApply={() => applyMutation.mutate()}
              onChange={setExtraction}
            />
          </div>
        ) : null}

        {/* Parsed content */}
        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <article className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
            <h2 className="font-display text-base font-semibold mb-3">
              Parsed text
            </h2>
            <pre className="max-h-[34rem] overflow-auto whitespace-pre-wrap rounded-lg border border-border/30 bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">
              {parsedText || 'No parsed CV text yet.'}
            </pre>
          </article>
          <article className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
            <h2 className="font-display text-base font-semibold mb-3">
              Structured data
            </h2>
            <pre className="max-h-[34rem] overflow-auto whitespace-pre-wrap rounded-lg border border-border/30 bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">
              {structuredPreview === '{}' ? 'No structured data yet.' : structuredPreview}
            </pre>
          </article>
        </section>
      </div>
    </DashboardLayout>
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
