import { Suspense } from 'react'
import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

const MESSAGES: Record<string, string> = {
  // Auth.js also reports database (adapter) failures as Configuration
  Configuration: 'Sign-in is misconfigured on the server. Check the Google OAuth credentials and MONGODB_URI in .env; the server log has the exact cause.',
  AccessDenied: 'Access was denied. Make sure you approved the requested Google permissions.',
  Verification: 'The sign-in link is no longer valid. Try again.',
}

type SearchParams = Promise<{ error?: string }>

async function ErrorDetails({ searchParams }: { searchParams: SearchParams }) {
  const { error } = await searchParams
  const message = (error && MESSAGES[error]) || 'Something went wrong while signing in. Try again.'
  return (
    <>
      <p className="mt-2 text-sm leading-6 text-fg-2">{message}</p>
      {error && <p className="meta mt-3">Error code {error}</p>}
    </>
  )
}

export default function AuthErrorPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-page p-6">
      <Logo />
      <div className="surface w-full max-w-md p-8">
        <h1 className="text-xl font-medium text-fg">Sign-in failed</h1>
        {/* searchParams is request data, so it streams inside Suspense (Next 16 prerendering) */}
        <Suspense fallback={<p className="mt-2 text-sm text-fg-2">Loading details</p>}>
          <ErrorDetails searchParams={searchParams} />
        </Suspense>
        <Link
          href="/auth/signin"
          className="btn btn-primary mt-6"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  )
}
