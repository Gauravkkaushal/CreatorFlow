'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Link2,
  Settings,
  Clock,
  Shield,
  Info,
  ChevronDown,
} from 'lucide-react'
import { Youtube } from '@/components/icons/youtube'
import { DEMO_CHANNEL, isClientDemoMode } from '@/lib/demo-mode'
import { formatRelativeTime, getInitials, formatNumber } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'

type SyncFrequency = '1h' | '6h' | '12h' | '24h' | 'manual'

interface ChannelData {
  channelId: string
  channelTitle: string
  channelDescription?: string
  thumbnailUrl?: string
  subscriberCount?: number
  videoCount?: number
}

const SYNC_FREQUENCY_LABELS: Record<SyncFrequency, string> = {
  '1h': 'Every 1 hour',
  '6h': 'Every 6 hours',
  '12h': 'Every 12 hours',
  '24h': 'Every 24 hours',
  'manual': 'Manual only',
}

const INTEGRATIONS = [
  {
    id: 'youtube',
    name: 'YouTube Data API',
    description: 'Reads your channel, videos and comments for the audience analysis',
    icon: Youtube,
    color: 'text-negative',
    bg: 'bg-negative-soft',
    status: 'demo' as const,
    scopes: ['Read channel info', 'Fetch recent videos', 'Access comments'],
  },
]

export default function IntegrationsPage() {
  const isDemo = isClientDemoMode()
  const [syncing, setSyncing] = useState(false)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [syncFrequency, setSyncFrequency] = useState<SyncFrequency>('6h')
  const [connected, setConnected] = useState<string[]>(['youtube'])
  const [showSetupGuide, setShowSetupGuide] = useState(false)
  // Live mode starts empty so a real user never sees the sample channel while theirs loads
  const [channel, setChannel] = useState<ChannelData | null>(isDemo ? DEMO_CHANNEL : null)
  const [loadingChannel, setLoadingChannel] = useState(true)
  const [syncSuccess, setSyncSuccess] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [channelError, setChannelError] = useState<string | null>(null)
  const [customChannelId, setCustomChannelId] = useState('')
  const [connectingManual, setConnectingManual] = useState(false)

  useEffect(() => {
    // Demo mode has no session: the channel API is protected, so use the sample channel
    if (isDemo) {
      setLoadingChannel(false)
      return
    }

    fetch('/api/channel')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setChannel(data.data)
        } else {
          // Show why: expired sign-in, API not enabled, quota, or no channel on this Google account
          setChannelError(data.error || data.message || 'No YouTube channel found on this Google account.')
        }
      })
      .catch((err) => {
        console.warn('Failed to load channel info:', err)
      })
      .finally(() => {
        setLoadingChannel(false)
      })
  }, [isDemo])

  const handleSync = async () => {
    if (!channel) return
    setSyncing(true)
    setSyncSuccess(false)
    setSyncError(null)

    if (isDemo) {
      // Simulated sync: the sample data has nothing to fetch
      await new Promise((resolve) => setTimeout(resolve, 1200))
      setSyncing(false)
      setSyncSuccess(true)
      setLastSync(new Date())
      setTimeout(() => setSyncSuccess(false), 4000)
      return
    }

    try {
      const res = await fetch('/api/channel/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId: channel.channelId }),
      })

      const data = await res.json()
      if (data.success) {
        setSyncSuccess(true)
        setLastSync(new Date())
        setTimeout(() => setSyncSuccess(false), 4000)
      } else {
        setSyncError(data.error || 'Failed to sync channel')
        setTimeout(() => setSyncError(null), 5000)
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Network error')
      setTimeout(() => setSyncError(null), 5000)
    } finally {
      setSyncing(false)
    }
  }

  const handleConnectChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customChannelId.trim()) return

    setConnectingManual(true)
    setSyncError(null)

    try {
      const res = await fetch('/api/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId: customChannelId.trim() }),
      })
      const data = await res.json()
      if (data.success && data.data) {
        setChannel(data.data)
        setCustomChannelId('')
        setSyncSuccess(true)
        setTimeout(() => setSyncSuccess(false), 3000)
      } else {
        setSyncError(data.error || 'Channel not found')
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to connect channel')
    } finally {
      setConnectingManual(false)
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Channel connection"
        description="Your YouTube channel, sync settings and API keys"
        actions={
          <span className="tag">
            <span className={`h-1.5 w-1.5 rounded-full ${isDemo ? 'bg-caution' : 'bg-positive'}`} />
            {isDemo ? 'Demo mode' : 'Live mode'}
          </span>
        }
      />

      {/* Mode notice */}
      {isDemo ? (
        <div className="flex items-start gap-3 rounded-xl border border-caution/25 bg-caution-soft p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-caution" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-medium text-fg">You are using sample data</p>
            <p className="mt-1 text-[13px] leading-5 text-fg-2">
              To use your real channel, set <code className="bg-caution-soft px-1 rounded">DEMO_MODE=false</code> and{' '}
              <code className="bg-caution-soft px-1 rounded">NEXT_PUBLIC_DEMO_MODE=false</code> in <code className="bg-caution-soft px-1 rounded">.env.local</code>, add your Google OAuth keys, and restart the app.
            </p>
            <button onClick={() => setShowSetupGuide((value) => !value)} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-fg underline decoration-line-strong underline-offset-2 hover:decoration-fg">
              {showSetupGuide ? 'Hide setup steps' : 'Show setup steps'}
            </button>
            {showSetupGuide && (
              <ol className="mt-3 list-decimal space-y-1 pl-4 text-[13px] leading-5 text-fg-2">
                <li>In Google Cloud Console, enable YouTube Data API v3 and YouTube Analytics API.</li>
                <li>Create an OAuth client (Web application) with redirect URI <code>http://localhost:3000/api/auth/callback/google</code>.</li>
                <li>Put <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> and <code>NEXTAUTH_SECRET</code> in <code>.env.local</code>; add <code>GEMINI_API_KEY</code> and <code>MONGODB_URI</code> for AI and saved data.</li>
                <li>Restart the app, then sign in with the Google account that owns your channel.</li>
              </ol>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-positive/25 bg-positive-soft p-4">
          <CheckCircle2 className="w-4 h-4 text-positive mt-0.5 shrink-0" strokeWidth={1.5} />
          <div className="flex-1">
            <p className="text-sm font-medium text-fg">Live mode is on</p>
            <p className="mt-1 text-[13px] leading-5 text-fg-2">
              Live authentication and YouTube API access are enabled. Connect your YouTube channel via Google OAuth or paste your Channel ID below.
            </p>
          </div>
        </div>
      )}

      {/* Connected Channel */}
      <div className="surface overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <h2 className="text-base font-medium text-fg">Connected channel</h2>
        </div>
        <div className="p-5">
          {!channel ? (
            loadingChannel ? (
              <div role="status" className="flex items-center gap-3 text-sm text-fg-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-fg-2" /> Loading your channel
              </div>
            ) : (
              <div className="space-y-2">
                {channelError && (
                  <p role="alert" className="flex items-start gap-1.5 text-sm text-negative">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} /> {channelError}
                  </p>
                )}
                <p className="text-sm text-fg-2">
                  No channel connected yet. <a href="/auth/signin" className="font-medium text-accent-ink underline underline-offset-2">Sign in with Google</a> using the account that owns your channel.
                </p>
              </div>
            )
          ) : (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {channel.thumbnailUrl ? (
              <Image
                src={channel.thumbnailUrl}
                alt={channel.channelTitle}
                width={56}
                height={56}
                className="w-14 h-14 rounded-full border border-line"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-raised text-sm font-medium text-fg">
                {getInitials(channel.channelTitle)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-medium text-fg">{channel.channelTitle}</h3>
                {isDemo && <span className="tag">Demo</span>}
              </div>
              <p className="meta mt-0.5">{channel.channelId}</p>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-[13px] text-fg-2">
                {channel.subscriberCount !== undefined && (
                  <span>
                    <span className="font-mono text-fg tabular-nums">{formatNumber(channel.subscriberCount)}</span> subscribers
                  </span>
                )}
                {channel.videoCount !== undefined && (
                  <span><span className="font-mono text-fg tabular-nums">{channel.videoCount}</span> videos</span>
                )}
                <span className="flex items-center gap-1 text-fg-3">
                  <Clock className="w-3 h-3" strokeWidth={1.5} /> {lastSync ? `Last sync ${formatRelativeTime(lastSync)}` : isDemo ? 'Last sync 2 hours ago' : 'Not synced this session'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {syncSuccess && (
                <span className="flex items-center gap-1 text-xs text-positive font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Synced
                </span>
              )}
              {syncError && (
                <span className="flex items-center gap-1 text-xs text-negative font-medium">
                  <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} /> {syncError}
                </span>
              )}
              <button
                onClick={handleSync}
                disabled={syncing}
                className="btn btn-secondary btn-sm"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                {syncing ? 'Syncing' : 'Sync now'}
              </button>
            </div>
          </div>
          )}

          {/* Connect by Channel ID form */}
          {!isDemo && (
            <form onSubmit={handleConnectChannel} className="mt-5 pt-4 border-t border-line flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                aria-label="Channel ID"
                placeholder="Or connect by channel ID, like UC_x5XG1OV2P6uZZ5FSM9Ttw"
                value={customChannelId}
                onChange={(e) => setCustomChannelId(e.target.value)}
                className="field flex-1"
              />
              <button
                type="submit"
                disabled={connectingManual || !customChannelId.trim()}
                className="btn btn-secondary"
              >
                {connectingManual ? 'Connecting' : 'Switch channel'}
              </button>
            </form>
          )}

          {/* Sync progress */}
          {syncing && (
            <div role="status" className="mt-4 space-y-2 rounded-lg border border-line bg-canvas p-3">
              <p className="text-[13px] text-fg">Syncing channel data with YouTube</p>
              <div className="h-1 overflow-hidden rounded-full bg-raised">
                <div className="h-full w-3/5 rounded-full bg-fg-2" />
              </div>
              <p className="text-xs text-fg-3">Fetching your latest videos and comments</p>
            </div>
          )}
        </div>
      </div>

      {/* Sync Settings */}
      <div className="surface overflow-hidden">
        <div className="p-5 border-b border-line">
          <h2 className="text-base font-medium text-fg">Sync settings</h2>
          <p className="mt-0.5 text-[13px] text-fg-3">How often channel data refreshes</p>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label htmlFor="sync-frequency" className="label">Sync frequency</label>
            <div className="relative">
              <select
                value={syncFrequency}
                onChange={(e) => setSyncFrequency(e.target.value as SyncFrequency)}
                id="sync-frequency"
                className="field appearance-none pr-8"
              >
                {(Object.entries(SYNC_FREQUENCY_LABELS) as [SyncFrequency, string][]).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-3 pointer-events-none" />
            </div>
          </div>

          <div className="divide-y divide-line rounded-lg border border-line">
            {[
              { label: 'Analyze new comments automatically', sub: 'Runs the audience analysis when new comments arrive', enabled: true },
              { label: 'Sync video stats', sub: 'Keeps views and engagement up to date', enabled: true },
              { label: 'Weekly email summary', sub: 'New audience topics and video ideas, once a week', enabled: false },
            ].map((setting) => (
              <div key={setting.label} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm text-fg">{setting.label}</p>
                  <p className="mt-0.5 text-[13px] text-fg-3">{setting.sub}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked={setting.enabled} aria-label={setting.label} className="sr-only peer" />
                  <div className="relative h-5 w-9 rounded-full bg-hover transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-ink after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-fg after:transition-transform after:content-[''] peer-checked:after:translate-x-4" />
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* API Integrations list */}
      <div className="surface overflow-hidden">
        <div className="p-5 border-b border-line">
          <h2 className="text-base font-medium text-fg">API connections</h2>
        </div>
        <div className="divide-y divide-line">
          {INTEGRATIONS.map((integration) => (
            <div key={integration.id} className="flex items-start gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-raised">
                <integration.icon className="h-5 w-5 text-fg-2" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-medium text-fg">{integration.name}</h3>
                  <span className="tag">
                    <span className={`h-1.5 w-1.5 rounded-full ${connected.includes(integration.id) ? 'bg-positive' : 'bg-fg-3'}`} />
                    {connected.includes(integration.id) ? 'Connected' : 'Not connected'}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-fg-2">{integration.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {integration.scopes.map((scope) => (
                    <span key={scope} className="tag">
                      <Shield className="h-3 w-3 text-fg-3" strokeWidth={1.5} /> {scope}
                    </span>
                  ))}
                </div>
              </div>
              <button onClick={() => setConnected((current) => current.includes(integration.id) ? current.filter((id) => id !== integration.id) : [...current, integration.id])} className="btn btn-secondary btn-sm shrink-0">
                <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} /> {connected.includes(integration.id) ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Environment variables guide */}
      <div className="surface p-5 text-sm">
        <div className="flex items-center gap-2 mb-3">
          <Settings className="w-4 h-4 text-fg-3" strokeWidth={1.5} />
          <h3 className="text-sm font-medium text-fg">Required environment variables</h3>
        </div>
        <div className="divide-y divide-line font-mono text-xs">
          {[
            { key: 'YOUTUBE_API_KEY', desc: 'Google Cloud Console → APIs & Services', required: true },
            { key: 'GEMINI_API_KEY', desc: 'Google AI Studio → API Keys', required: true },
            { key: 'MONGODB_URI', desc: 'MongoDB Atlas connection string', required: true },
            { key: 'GOOGLE_CLIENT_ID', desc: 'Google OAuth 2.0 credentials', required: false },
            { key: 'GOOGLE_CLIENT_SECRET', desc: 'Google OAuth 2.0 credentials', required: false },
            { key: 'NEXTAUTH_SECRET', desc: 'Random string for session encryption', required: false },
          ].map(({ key, desc, required }) => (
            <div key={key} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
              <code className="text-fg">{key}</code>
              <span className="flex-1 text-fg-3"># {desc}</span>
              {required && <span className="font-sans text-xs text-fg-2">Required</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
