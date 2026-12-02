/**
 * Extra demo fixtures for the creator tools: a fuller comment inbox, an older
 * back catalog for the video doctor and sample competitor channels.
 */
import { DEMO_COMMENTS, DEMO_VIDEOS } from '@/lib/demo-mode'
import type { InboxComment } from '@/lib/comments'
import type { YouTubeVideo } from '@/types'

const v = (id: string, title: string, publishedAt: string, viewCount: number, likeCount: number, commentCount: number, duration: string): YouTubeVideo => ({
  id, title, description: '', thumbnailUrl: '', publishedAt, privacyStatus: 'public', viewCount, likeCount, commentCount, duration,
})

/** Older uploads so the channel has a real baseline to compare against. */
export const DEMO_BACK_CATALOG: YouTubeVideo[] = [
  v('demo-video-4', 'I Rebuilt My Portfolio in 48 Hours (Next.js + Tailwind)', '2026-08-22T14:00:00Z', 142300, 6120, 811, 'PT18M05S'),
  v('demo-video-5', 'docker compose tutorial part 3 networking volumes env files and more', '2026-08-04T10:00:00Z', 9800, 241, 37, 'PT47M12S'),
  v('demo-video-6', 'Why Your useEffect Runs Twice', '2026-07-25T14:00:00Z', 61500, 2980, 402, 'PT11M40S'),
  v('demo-video-7', 'Git Rebase vs Merge: Which One Should You Use?', '2026-07-07T10:00:00Z', 33600, 1214, 163, 'PT16M22S'),
  v('demo-video-8', 'CSS Grid Layouts', '2026-06-23T10:00:00Z', 14200, 402, 41, 'PT24M10S'),
  v('demo-video-9', '5 VS Code Extensions I Use Every Day (2026)', '2026-06-13T14:00:00Z', 52800, 2033, 276, 'PT9M48S'),
  v('demo-video-10', 'Postgres Indexes Explained With Real Queries', '2026-05-26T10:00:00Z', 27400, 1190, 158, 'PT22M31S'),
]

export const DEMO_LIBRARY: YouTubeVideo[] = [...(DEMO_VIDEOS as YouTubeVideo[]), ...DEMO_BACK_CATALOG]

const c = (id: string, videoId: string, authorName: string, text: string, likeCount: number, publishedAt: string): InboxComment => ({ id, videoId, authorName, text, likeCount, publishedAt })

/** The original demo comments plus praise, complaints, Hinglish, repeat viewers and spam. */
export const DEMO_INBOX: InboxComment[] = [
  ...DEMO_COMMENTS,
  c('c10', 'demo-video-1', 'Priya Sharma', 'The middleware section finally made it click. Thank you!', 19, '2026-11-19T07:40:00Z'),
  c('c11', 'demo-video-1', 'Rohit Verma', 'Bhai kya aap Next.js auth pe bhi ek video bana sakte ho? NextAuth v5 bahut confusing hai', 33, '2026-11-19T12:05:00Z'),
  c('c12', 'demo-video-1', 'Nina Patel', 'Audio is too low after 12:30, had to max my volume', 14, '2026-11-20T09:18:00Z'),
  c('c13', 'demo-video-1', 'CryptoKing Signals', 'Make $500 a day with crypto, DM me on telegram +18885550123', 0, '2026-11-20T10:00:00Z'),
  c('c14', 'demo-video-2', 'Alex Chen', 'Does the use() hook replace useEffect for data fetching now?', 24, '2026-11-10T16:40:00Z'),
  c('c15', 'demo-video-2', 'Priya Sharma', 'Could you do a part 2 on Server Actions with forms?', 21, '2026-11-11T08:12:00Z'),
  c('c16', 'demo-video-2', 'Marco Rossi', 'This is the clearest React 19 video I have found. Underrated channel.', 17, '2026-11-11T13:55:00Z'),
  c('c17', 'demo-video-2', 'Kenji Watanabe', 'The code at 8:10 does not work on React 19.1, getting a hydration error', 12, '2026-11-12T06:30:00Z'),
  c('c18', 'demo-video-3', 'Aisha Khan', 'Generics finally make sense. Mast explanation!', 26, '2026-09-01T11:20:00Z'),
  c('c19', 'demo-video-3', 'Priya Sharma', 'Can you explain conditional types next? The infer keyword confuses me', 30, '2026-09-02T08:45:00Z'),
  c('c20', 'demo-video-3', 'Tom Wilson', 'Way too fast in the second half, hard to follow', 9, '2026-09-02T19:10:00Z'),
  c('c21', 'demo-video-3', 'Sub4Sub Daily', 'Nice video! Check out my channel and subscribe to my channel too www.example-sub.com', 1, '2026-09-03T05:00:00Z'),
]

export interface CompetitorChannel {
  channelId: string
  channelTitle: string
  handle: string
  subscriberCount: number
  videos: YouTubeVideo[]
}

export const DEMO_COMPETITORS: CompetitorChannel[] = [
  {
    channelId: 'UC_demo_codecraft', channelTitle: 'CodeCraft', handle: '@codecraft', subscriberCount: 412000,
    videos: [
      v('cc-1', 'Auth.js v5 in 20 Minutes (App Router)', '2026-11-24T15:00:00Z', 388000, 14200, 1210, 'PT20M11S'),
      v('cc-2', 'Tailwind v4: What Changed', '2026-11-17T15:00:00Z', 96000, 3900, 310, 'PT12M40S'),
      v('cc-3', 'Building a SaaS Dashboard From Scratch', '2026-11-10T15:00:00Z', 121000, 4800, 402, 'PT58M02S'),
      v('cc-4', 'Zod Validation Crash Course', '2026-11-03T15:00:00Z', 88000, 3100, 190, 'PT15M30S'),
      v('cc-5', 'React Query in 2026', '2026-10-27T15:00:00Z', 104000, 4100, 288, 'PT18M45S'),
      v('cc-6', 'I Replaced My Backend With Server Actions', '2026-10-20T15:00:00Z', 296000, 11800, 1650, 'PT14M20S'),
    ],
  },
  {
    channelId: 'UC_demo_shipfast', channelTitle: 'Ship Fast Dev', handle: '@shipfastdev', subscriberCount: 96000,
    videos: [
      v('sf-1', 'Deploying Node.js to a $5 VPS', '2026-11-26T12:00:00Z', 41000, 1900, 220, 'PT16M10S'),
      v('sf-2', 'Stop Using localStorage for JWTs', '2026-11-19T12:00:00Z', 118000, 5600, 980, 'PT9M55S'),
      v('sf-3', 'Express vs Fastify Benchmarks', '2026-11-12T12:00:00Z', 26000, 900, 140, 'PT13M02S'),
      v('sf-4', 'Postgres Full Text Search', '2026-11-05T12:00:00Z', 22000, 870, 75, 'PT21M44S'),
      v('sf-5', 'My Node.js Project Structure', '2026-10-29T12:00:00Z', 31000, 1200, 160, 'PT11M33S'),
    ],
  },
  {
    channelId: 'UC_demo_frontendfm', channelTitle: 'Frontend FM', handle: '@frontendfm', subscriberCount: 187000,
    videos: [
      v('ff-1', 'CSS Has Changed. Here Is What to Learn in 2026', '2026-11-25T17:00:00Z', 74000, 3300, 350, 'PT17M20S'),
      v('ff-2', 'View Transitions in 5 Minutes', '2026-11-18T17:00:00Z', 39000, 1800, 120, 'PT5M12S'),
      v('ff-3', 'Every React Hook Explained', '2026-11-11T17:00:00Z', 205000, 9900, 840, 'PT34M50S'),
      v('ff-4', 'Container Queries Are Ready', '2026-11-04T17:00:00Z', 35000, 1500, 98, 'PT10M41S'),
      v('ff-5', 'Accessible Modals the Right Way', '2026-10-28T17:00:00Z', 28000, 1300, 85, 'PT14M05S'),
    ],
  },
]
