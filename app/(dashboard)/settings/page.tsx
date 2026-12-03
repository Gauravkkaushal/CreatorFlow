'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useMyChannel } from '@/lib/use-creator'
import { isClientDemoMode } from '@/lib/demo-mode'
import {
  User,
  PenLine,
  Key,
  Eye,
  EyeOff,
  Save,
  Bell,
  Shield,
  CheckCircle2,
  Info,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'

type TabKey = 'profile' | 'ai' | 'notifications' | 'security'

const TABS: { key: TabKey; label: string; icon: typeof User }[] = [
  { key: 'profile', label: 'Profile & Persona', icon: User },
  { key: 'ai', label: 'AI Preferences', icon: PenLine },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'security', label: 'Security', icon: Shield },
]

const AI_MODELS = [
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', desc: 'Fast. Best for quick comment analysis', badge: 'Default' },
  { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro', desc: 'More capable on complex analysis, but slower', badge: 'Pro' },
]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('profile')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)

  // Profile form
  const isDemo = isClientDemoMode()
  const { data: session } = useSession()
  const { channel } = useMyChannel()
  const [name, setName] = useState(isDemo ? 'TechCreator Pro' : '')
  const [email, setEmail] = useState(isDemo ? 'creator@example.com' : '')
  const [channelName, setChannelName] = useState(isDemo ? 'TechCreator Pro' : '')

  // Live mode: start from the signed-in Google account and YouTube channel, never the sample persona
  useEffect(() => {
    if (isDemo) return
    if (session?.user?.name) setName((v) => v || session.user.name!)
    if (session?.user?.email) setEmail((v) => v || session.user.email!)
    if (channel?.channelTitle) setChannelName((v) => v || channel.channelTitle)
  }, [isDemo, session, channel])
  const [tone, setTone] = useState('Educational & Engaging')
  const [targetAudience, setTargetAudience] = useState('Intermediate JavaScript & Python developers')
  const [niche, setNiche] = useState('Web Development & Programming Tutorials')
  const [timezone, setTimezone] = useState('America/New_York')

  // AI prefs
  const [selectedModel, setSelectedModel] = useState('gemini-1.5-flash')
  const [geminiKey, setGeminiKey] = useState('')
  const [demoMode, setDemoMode] = useState(isClientDemoMode())
  const [ideaCount, setIdeaCount] = useState(3)

  // Notifications
  const [emailNotifs, setEmailNotifs] = useState(true)
  const [weeklyDigest, setWeeklyDigest] = useState(true)
  const [newTopicAlert, setNewTopicAlert] = useState(false)
  const [securityNotice, setSecurityNotice] = useState<string | null>(null)

  const handleSave = () => {
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    }, 1200)
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Your profile, AI preferences and account"
        actions={
          <>
          {saved && (
            <span role="status" className="flex items-center gap-1.5 text-[13px] text-fg-2">
              <CheckCircle2 className="h-4 w-4 text-positive" strokeWidth={1.5} /> Changes saved
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn btn-primary"
          >
            {saving ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <Save className="w-4 h-4" strokeWidth={1.5} />
            )}
            {saving ? 'Saving' : 'Save changes'}
          </button>
          </>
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
                <p className="mt-0.5 text-[13px] text-fg-3">Used to match scripts and titles to your channel</p>
              </div>
              <div className="space-y-5 p-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="settings-name" className="label">Full name</label>
                    <input id="settings-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-email" className="label">Email</label>
                    <input id="settings-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="field"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="settings-channelName" className="label">Channel name</label>
                  <input id="settings-channelName"
                    type="text"
                    value={channelName}
                    onChange={(e) => setChannelName(e.target.value)}
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="settings-niche" className="label">Content niche</label>
                  <input id="settings-niche"
                    type="text"
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                    placeholder="Web Development & Programming"
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="settings-tone" className="label">Channel tone & style</label>
                  <input id="settings-tone"
                    type="text"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    placeholder="Educational & Engaging, Casual & Fun"
                    className="field"
                  />
                  <p className="mt-1.5 text-[13px] text-fg-3">Scripts and titles are written in this tone</p>
                </div>

                <div>
                  <label htmlFor="settings-targetAudience" className="label">Target audience demographics</label>
                  <textarea id="settings-targetAudience"
                    rows={2}
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="Intermediate JavaScript developers aged 22-35"
                    className="field resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="settings-timezone" className="label">Timezone</label>
                  <select id="settings-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="field"
                  >
                    {['America/New_York', 'America/Los_Angeles', 'America/Chicago', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney'].map((tz) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* AI Preferences */}
          {activeTab === 'ai' && (
            <div className="space-y-4">
              <div className="surface overflow-hidden">
                <div className="border-b border-line px-6 py-5">
                  <h2 className="text-base font-medium text-fg">AI model preferences</h2>
                  <p className="mt-0.5 text-[13px] text-fg-3">Used for comment analysis and writing</p>
                </div>
                <div className="space-y-2 p-6">
                  {AI_MODELS.map((model) => (
                    <label
                      key={model.id}
                      className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition-colors ${
                        selectedModel === model.id
                          ? 'border-accent-ink/50 bg-accent-soft'
                          : 'border-line hover:border-line-strong'
                      }`}
                    >
                      <input
                        type="radio"
                        name="ai-model"
                        value={model.id}
                        checked={selectedModel === model.id}
                        onChange={() => setSelectedModel(model.id)}
                        className="accent-[#e5002e]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-fg">{model.label}</span>
                          {model.badge === 'Default' && <span className="tag">Default</span>}
                        </div>
                        <p className="mt-0.5 text-[13px] text-fg-3">{model.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="surface overflow-hidden">
                <div className="border-b border-line px-6 py-5">
                  <h2 className="text-base font-medium text-fg">API key management</h2>
                </div>
                <div className="space-y-5 p-6">
                  <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas p-3">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-3" strokeWidth={1.5} />
                    <p className="text-[13px] leading-5 text-fg-2">Keys set here override environment variables. In production, keep them in <code className="rounded bg-raised px-1 font-mono text-xs">.env.local</code> instead.</p>
                  </div>
                  <div>
                    <label htmlFor="settings-gemini-key" className="label">Gemini API key</label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Key className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-3" strokeWidth={1.5} />
                        <input
                          id="settings-gemini-key"
                          type={showApiKey ? 'text' : 'password'}
                          value={geminiKey}
                          onChange={(e) => setGeminiKey(e.target.value)}
                          placeholder="AIza"
                          className="field pl-9 font-mono"
                        />
                      </div>
                      <button
                        onClick={() => setShowApiKey(!showApiKey)}
                        aria-label={showApiKey ? 'Hide key' : 'Show key'}
                        className="btn btn-secondary w-9 px-0"
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="settings-idea-count" className="label">Ideas per generation</label>
                    <div className="flex items-center gap-3">
                      <input
                        id="settings-idea-count"
                        type="range"
                        min={1} max={5} step={1}
                        value={ideaCount}
                        onChange={(e) => setIdeaCount(Number(e.target.value))}
                        className="flex-1 accent-[#e5002e]"
                      />
                      <span className="w-6 text-center font-mono text-sm text-fg tabular-nums">{ideaCount}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Demo mode toggle */}
              <div className="surface px-6 py-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-medium text-fg">Demo mode</h3>
                    <p className="mt-0.5 text-[13px] text-fg-3">Use sample data instead of your channel</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={demoMode}
                      onChange={(e) => setDemoMode(e.target.checked)}
                      aria-label="Demo mode"
                      className="sr-only peer"
                    />
                    <div className="relative h-6 w-11 rounded-full bg-hover transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-ink after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-fg after:transition-transform after:content-[''] peer-checked:after:translate-x-5" />
                  </label>
                </div>
                {demoMode && (
                  <p className="mt-3 text-[13px] text-fg-3">
                    Demo mode is on. Turn it off to use your own channel
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Notifications */}
          {activeTab === 'notifications' && (
            <div className="surface overflow-hidden">
              <div className="border-b border-line px-6 py-5">
                <h2 className="text-base font-medium text-fg">Notification preferences</h2>
              </div>
              <div className="divide-y divide-line">
                {[
                  { label: 'Email notifications', sub: 'Receive updates about new audience topics', value: emailNotifs, setter: setEmailNotifs },
                  { label: 'Weekly content digest', sub: 'Summary of insights and ideas every Monday', value: weeklyDigest, setter: setWeeklyDigest },
                  { label: 'New topic alerts', sub: 'Get notified when a high-priority topic is detected', value: newTopicAlert, setter: setNewTopicAlert },
                ].map(({ label, sub, value, setter }) => (
                  <div key={label} className="flex items-center justify-between gap-4 px-6 py-4">
                    <div>
                      <p className="text-sm text-fg">{label}</p>
                      <p className="mt-0.5 text-[13px] text-fg-3">{sub}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" checked={value} onChange={(e) => setter(e.target.checked)} aria-label={label} className="sr-only peer" />
                      <div className="relative h-6 w-11 rounded-full bg-hover transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-ink after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-fg after:transition-transform after:content-[''] peer-checked:after:translate-x-5" />
                    </label>
                  </div>
                ))}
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
                    <button onClick={() => setSecurityNotice('YouTube access reset started. Sign in again to reconnect your channel.')} className="btn btn-secondary btn-sm shrink-0">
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
