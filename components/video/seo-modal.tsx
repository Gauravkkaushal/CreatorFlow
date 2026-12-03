'use client'

import { useState } from 'react'
import { CheckCircle2, FileText, PenLine, Tag, X } from 'lucide-react'
import type { YouTubeVideo } from '@/types'

export interface SEOResult {
  titles: string[]
  tags: string[]
  description: string
}

const getThumbnailConcepts = (title: string) => [
  `Split-screen: Code on left, result on right — bold "${title.split(' ').slice(0, 3).join(' ')}" text`,
  `Dark theme terminal screenshot with bold red title overlay`,
  `Face + code editor split with arrow pointing to key section, orange "COMPLETE GUIDE" stamp`,
]

interface Props {
  video: YouTubeVideo
  loading: boolean
  result: SEOResult | null
  error: string | null
  onClose: () => void
}

/** AI title, tag and description suggestions for one video. */
export function SeoModal({ video, loading, result, error, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<'titles' | 'tags' | 'description'>('titles')
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-card border border-line rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-raised rounded-lg flex items-center justify-center">
              <PenLine className="w-4 h-4 text-fg" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-base font-medium text-fg">AI SEO optimizer</h2>
              <p className="text-xs text-fg-3 truncate max-w-sm">{video.title}</p>
            </div>
          </div>
          <button onClick={() => onClose()} className="text-fg-3 hover:text-fg-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error ? (
          <div role="alert" className="m-5 rounded-xl border border-negative/30 bg-negative-soft px-4 py-3 text-sm text-fg">{error}</div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center h-52 gap-3">
            <div className="w-10 h-10 border-4 border-line-strong border-t-fg-2 rounded-full animate-spin" />
            <p className="text-sm text-fg-3">Optimizing for search rankings</p>
          </div>
        ) : result ? (
          <>
            {/* Tabs */}
            <div className="flex border-b border-line">
              {([
                { key: 'titles' as const, label: 'Title Suggestions', icon: FileText },
                { key: 'tags' as const, label: 'Tags', icon: Tag },
                { key: 'description' as const, label: 'Description', icon: FileText },
              ]).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${
                    activeTab === key
                      ? 'text-accent-ink border-b-2 border-line-strong bg-raised'
                      : 'text-fg-3 hover:text-fg'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.5} /> {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {activeTab === 'titles' && (
                <div className="space-y-2">
                  <p className="text-xs text-fg-3 mb-3">AI-generated SEO-optimized title alternatives:</p>
                  {result.titles.map((title, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 border border-line rounded-xl hover:border-line-strong hover:bg-raised group transition-colors">
                      <span className="w-6 h-6 bg-raised rounded-full flex items-center justify-center text-fg text-xs font-medium shrink-0">{i + 1}</span>
                      <p className="text-sm text-fg flex-1">{title}</p>
                      <button
                        onClick={() => navigator.clipboard.writeText(title)}
                        className="opacity-0 group-hover:opacity-100 px-2 py-1 text-xs text-accent-ink hover:bg-raised rounded-lg transition-colors"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                  {/* Thumbnail concepts */}
                  <div className="mt-4 p-4 bg-raised border border-line-strong rounded-xl">
                    <h4 className="text-xs font-medium text-accent-ink mb-2">🖼 A/B Thumbnail Concepts</h4>
                    <div className="space-y-1.5">
                      {getThumbnailConcepts(video.title).map((concept, i) => (
                        <p key={i} className="text-xs text-accent-ink">{i + 1}. {concept}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'tags' && (
                <div>
                  <p className="text-xs text-fg-3 mb-3">Optimized YouTube tags for discoverability:</p>
                  <div className="flex flex-wrap gap-2">
                    {result.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-raised text-accent-ink text-xs font-medium rounded-full border border-line-strong"
                      >
                        <Tag className="w-2.5 h-2.5" /> {tag}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(result.tags.join(', '))}
                    className="mt-4 inline-flex items-center gap-1.5 px-3 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Copy All Tags
                  </button>
                </div>
              )}
              {activeTab === 'description' && (
                <div>
                  <p className="text-xs text-fg-3 mb-3">Optimized YouTube description with timestamps and CTAs:</p>
                  <textarea
                    className="w-full h-64 px-3 py-2.5 text-xs text-fg border border-line rounded-lg focus:outline-none resize-none font-mono"
                    value={result.description}
                    readOnly
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(result.description)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Copy Description
                  </button>
                </div>
              )}
            </div>
          </>
        ) : null}

        <div className="p-5 border-t border-line">
          <button onClick={() => onClose()} className="w-full px-4 py-2.5 border border-line text-sm text-fg-2 rounded-lg hover:bg-raised transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
