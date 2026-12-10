'use client'

import { useState } from 'react'
import { signIn, useSession } from 'next-auth/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiCall } from '@/lib/use-insights'
import { useMyChannel } from '@/lib/use-creator'
import { isClientDemoMode } from '@/lib/demo-mode'
import { User, Save, Shield, CheckCircle2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'

type TabKey = 'profile' | 'security'
type Persona = { niche: string; tone: string; targetAudience: string }

const TABS: { key: TabKey; label: string; icon: typeof User }[] = [
  { key: 'profile', label: 'Profile & Persona', icon: User },
  { key: 'security', label: 'Security', icon: Shield },
]

const DEMO_PERSONA: Persona = {
  niche: 'Web Development & Programming Tutorials',
  tone: 'Educational & Engaging',
  targetAudience: 'Intermediate JavaScript & Python developers',
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('profile')
  const [securityNotice, setSecurityNotice] = useState<string | null>(null)

  const isDemo = isClientDemoMode()
  const { data: session } = useSession()
  const { channel } = useMyChannel()
  const name = isDemo ? 'TechCreator Pro' : session?.user?.name
  const email = isDemo ? 'creator@example.com' : session?.user?.email

  const queryClient = useQueryClient()
  const saved = useQuery({ queryKey: ['settings'], queryFn: () => apiCall<Persona>('/api/settings'), enabled: !isDemo, staleTime: Infinity })
  const [edits, setEdits] = useState<Partial<Persona>>({})
  const persona = isDemo ? DEMO_PERSONA : saved.data && { ...saved.data, ...edits }
  const save = useMutation({
    mutationFn: (body: Persona) =>
      apiCall<Persona>('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    onSuccess: (data) => {
      queryClient.setQueryData(['settings'], data)
      setEdits({})
    },
  })

  const personaField = (key: keyof Persona) => ({
    id: `settings-${key}`,
    value: persona?.[key] ?? '',
    disabled: isDemo || !persona || save.isPending,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      save.reset()
      setEdits((prev) => ({ ...prev, [key]: e.target.value }))
    },
  })

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Your channel persona and account"
        actions={
          activeTab === 'profile' && (
            <>
              {save.isSuccess && (
                <span role="status" className="flex items-center gap-1.5 text-[13px] text-fg-2">
                  <CheckCircle2 className="h-4 w-4 text-positive" strokeWidth={1.5} /> Changes saved
                </span>
              )}
              <button
                onClick={() => persona && save.mutate(persona)}
                disabled={isDemo || save.isPending || Object.keys(edits).length === 0}
                className="btn btn-primary"
              >
                {save.isPending ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <Save className="w-4 h-4" strokeWidth={1.5} />
                )}
                {save.isPending ? 'Saving' : 'Save changes'}
              </button>
            </>
          )
        }
      />

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar tabs */}
        <div className="lg:w-52 shrink-0">
          <nav className="flex gap-0.5 overflow-x-auto lg:flex-col" aria-label="Settings sections">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                aria-current={activeTab === tab.key ? 'page' : undefined}
                className={`flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors lg:w-full ${
                  activeTab === tab.key
                    ? 'bg-raised text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
                    : 'text-fg-2 hover:bg-raised/60 hover:text-fg'
                }`}
              >
                <tab.icon className={`h-[18px] w-[18px] shrink-0 ${activeTab === tab.key ? 'text-accent-ink' : 'text-fg-3'}`} strokeWidth={1.5} />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Profile & Persona */}
          {activeTab === 'profile' && (
            <div className="surface overflow-hidden">
              <div className="border-b border-line px-6 py-5">
                <h2 className="text-base font-medium text-fg">Profile & channel persona</h2>
                <p className="mt-0.5 text-[13px] text-fg-3">
                  {isDemo ? 'This is a sample persona. Use your own channel to set and save yours' : 'Scripts, titles and replies are written to match this'}
                </p>
              </div>
              <div className="space-y-5 p-6">
                {saved.error && <p role="alert" className="text-[13px] text-negative">Could not load your settings: {saved.error.message}</p>}
                {save.error && <p role="alert" className="text-[13px] text-negative">Not saved: {save.error.message}</p>}

                {/* These come from Google and YouTube, so they are changed there */}
                <dl className="grid gap-4 sm:grid-cols-3">
                  {[
                    ['Name', name],
                    ['Email', email],
                    ['Channel', channel?.channelTitle],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="label">{label}</dt>
                      <dd className="truncate text-sm text-fg">{value || 'Not connected'}</dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <label htmlFor="settings-niche" className="label">Content niche</label>
                  <input type="text" maxLength={100} placeholder="Web Development & Programming" className="field" {...personaField('niche')} />
                </div>

                <div>
                  <label htmlFor="settings-tone" className="label">Channel tone & style</label>
                  <input type="text" maxLength={100} placeholder="Educational & Engaging, Casual & Fun" className="field" {...personaField('tone')} />
                </div>

                <div>
                  <label htmlFor="settings-targetAudience" className="label">Target audience demographics</label>
                  <textarea rows={2} maxLength={200} placeholder="Intermediate JavaScript developers aged 22-35" className="field resize-none" {...personaField('targetAudience')} />
                </div>
              </div>
            </div>
          )}

          {/* Security */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="surface overflow-hidden">
                <div className="border-b border-line px-6 py-5">
                  <h2 className="text-base font-medium text-fg">Account security</h2>
                </div>
                <div className="space-y-5 p-6">
                  <div className="flex items-center gap-3 rounded-lg border border-line p-4">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-positive" strokeWidth={1.5} />
                    <div>
                      <p className="text-sm text-fg">Signed in with Google</p>
                      <p className="mt-0.5 text-[13px] text-fg-3">Your account is protected by Google sign-in</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-line p-4">
                    <div>
                      <p className="text-sm text-fg">YouTube access</p>
                      <p className="mt-0.5 text-[13px] text-fg-3">Revoke access and sign in again</p>
                    </div>
                    <button onClick={() => signIn('google', { callbackUrl: '/settings' })} className="btn btn-secondary btn-sm shrink-0">
                      Reconnect
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-negative/25 p-4">
                    <div>
                      <p className="text-sm text-fg">Delete account</p>
                      <p className="mt-0.5 text-[13px] text-fg-3">Permanently remove your account and all its data</p>
                    </div>
                    <button onClick={() => setSecurityNotice('For your protection, account deletion requires support confirmation. No data has been removed.')} className="btn btn-sm shrink-0 border border-negative/40 text-negative hover:bg-negative-soft">
                      Delete account
                    </button>
                  </div>
                </div>
                {securityNotice && <div role="status" className="mx-6 mb-6 rounded-lg border border-caution/30 bg-caution-soft px-3 py-2 text-[13px] leading-5 text-fg">{securityNotice}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
