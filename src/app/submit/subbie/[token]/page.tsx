import { loadInvitation } from '@/lib/subbie-server'
import { OnboardingForm } from './onboarding-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Subcontractor onboarding · ECR', robots: { index: false, follow: false }, referrer: 'no-referrer' as const }

export default async function SubbiePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const link = await loadInvitation(token).catch(() => undefined)
  const message = link === null ? 'This link is no longer active. Contact ECR for a new link.'
    : !link ? 'We could not load your requirements. Please try again or contact ECR.'
    : link.pending ? 'Thanks, your paperwork is with ECR for review. Come back to this link once it has been reviewed.' : null
  return <main className="min-h-screen bg-slate-50 pb-16 text-slate-900">
    <header className="border-b-4 border-amber-400 bg-[#162040] text-white">
      <div className="mx-auto max-w-3xl px-5 py-7 sm:py-10">
        <div className="mb-4 text-xs font-bold tracking-[0.18em] text-amber-300">ECR  /  SUBCONTRACTORS</div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{link?.invite.company ?? 'Subcontractor onboarding'}</h1>
        {link && !message && <p className="mt-2 text-sm text-slate-200">{link.invite.first
          ? 'Complete your paperwork once. Save this link for renewals and new workers.'
          : 'Choose the documents or workers to update. Your signed agreement stays on file.'}</p>}
      </div>
    </header>
    <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-5">
      {message || !link ? <p className="rounded-xl border bg-white p-6">{message}</p>
        : <OnboardingForm key={link.invite.revision} invite={link.invite} token={token} />}
    </div>
  </main>
}
