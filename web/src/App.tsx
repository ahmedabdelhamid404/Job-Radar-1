import { BriefcaseBusiness } from 'lucide-react'

function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <div className="flex items-center gap-3 text-sm font-medium text-teal-700">
          <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          <span>Phase 1 scaffold</span>
        </div>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-normal text-slate-950 sm:text-5xl">
          Job Radar
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
          Firebase, React, and Python Cloud Functions are ready for the
          multi-tenant refactor.
        </p>
      </section>
    </main>
  )
}

export default App
