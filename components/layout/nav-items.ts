import {
  CalendarDays,
  Compass,
  Inbox,
  Lightbulb,
  PenLine,
  Plug,
  Radio,
  Scissors,
  ScrollText,
  Settings,
  Stethoscope,
  Telescope,
  UsersRound,
  Video,
} from 'lucide-react'

export type NavItem = { href: string; label: string; icon: typeof Compass; keywords?: string }

export const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Compass, keywords: 'dashboard overview' },
  { href: '/audience', label: 'Audience', icon: UsersRound, keywords: 'insights topics questions analysis' },
  { href: '/comments', label: 'Comment inbox', icon: Inbox, keywords: 'reply replies superfans spam' },
  { href: '/content-planner', label: 'Ideas and projects', icon: Lightbulb, keywords: 'planner kanban pipeline' },
  { href: '/script-studio', label: 'Script studio', icon: ScrollText, keywords: 'hook teleprompter write' },
  { href: '/calendar', label: 'Publishing calendar', icon: CalendarDays, keywords: 'schedule' },
  { href: '/stream-studio', label: 'Live studio', icon: Radio, keywords: 'stream livestream agenda' },
  { href: '/video-management', label: 'Video library', icon: Video, keywords: 'videos seo analytics' },
]

export const growItems: NavItem[] = [
  { href: '/title-lab', label: 'Title and thumbnail lab', icon: PenLine, keywords: 'title thumbnail ctr preview score' },
  { href: '/video-doctor', label: 'Video doctor', icon: Stethoscope, keywords: 'outlier underperform why views diagnose' },
  { href: '/competitors', label: 'Competitors', icon: Telescope, keywords: 'outliers niche channels track' },
  { href: '/repurpose', label: 'Repurpose', icon: Scissors, keywords: 'shorts community post instagram x twitter' },
]

export const footerItems: NavItem[] = [
  { href: '/integrations', label: 'Channel connection', icon: Plug, keywords: 'youtube connect integrations' },
  { href: '/settings', label: 'Settings', icon: Settings, keywords: 'preferences profile' },
]

export const allItems = [...navItems, ...growItems, ...footerItems]
