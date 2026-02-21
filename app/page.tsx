'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { HiShieldCheck, HiUserPlus, HiHome, HiSquares2X2, HiBell, HiChevronRight, HiCheck, HiXMark, HiArrowPath, HiDocumentText, HiTrash, HiPlus, HiArrowUpTray, HiUsers, HiMicrophone, HiVideoCamera, HiComputerDesktop, HiPhone, HiChatBubbleLeftRight, HiExclamationTriangle, HiInformationCircle, HiBars3, HiChevronDown, HiChevronUp } from 'react-icons/hi2'
import { RiXboxFill, RiGamepadFill } from 'react-icons/ri'
import { IoVideocam, IoNotifications } from 'react-icons/io5'
import { FiSend, FiShoppingCart } from 'react-icons/fi'
import { BiStore } from 'react-icons/bi'

// ========== CONSTANTS ==========
const MEMBERSHIP_AGENT_ID = '69992e4c37b6d94b64a41a4a'
const MERCHANDISE_AGENT_ID = '69992e375d02b31774efd8a4'
const NOTIFICATIONS_AGENT_ID = '69992e37cfb4f05aa49ea723'
const RAG_ID = '69992e0fe12ce168202f97af'

// ========== TYPES ==========
interface MembershipRequest {
  name: string
  email: string
  gamertag: string
  reason: string
  status: string
}

interface MerchandiseProduct {
  name: string
  price: string
  available: boolean
}

interface NotificationItem {
  id: string
  title: string
  type: string
  content: string
  priority: string
  requires_acknowledgment: boolean
  summary: string
  acknowledged: boolean
  created_at: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  products?: MerchandiseProduct[]
  followUp?: string
}

interface MockProduct {
  id: string
  name: string
  price: string
  category: string
  available: boolean
  image: string
}

interface MockRoom {
  id: string
  name: string
  participants: number
  status: string
  type: string
}

type ScreenType = 'landing' | 'dashboard' | 'video' | 'store' | 'notifications' | 'admin'

// ========== SAMPLE DATA ==========
const SAMPLE_PRODUCTS: MockProduct[] = [
  { id: '1', name: 'Rebel Society Hoodie', price: '$59.99', category: 'Apparel', available: true, image: 'hoodie' },
  { id: '2', name: 'Xbox Elite Controller Skin', price: '$24.99', category: 'Accessories', available: true, image: 'controller' },
  { id: '3', name: 'Neon Logo Tee', price: '$34.99', category: 'Apparel', available: true, image: 'tee' },
  { id: '4', name: 'Gaming Mouse Pad XL', price: '$29.99', category: 'Accessories', available: false, image: 'mousepad' },
  { id: '5', name: 'Rebel Snapback Cap', price: '$27.99', category: 'Apparel', available: true, image: 'cap' },
  { id: '6', name: 'LED Desk Strip Light', price: '$19.99', category: 'Gear', available: true, image: 'led' },
]

const SAMPLE_ROOMS: MockRoom[] = [
  { id: '1', name: 'General Lobby', participants: 8, status: 'active', type: 'group' },
  { id: '2', name: 'Tournament Planning', participants: 4, status: 'active', type: 'group' },
  { id: '3', name: 'Chill Zone', participants: 2, status: 'active', type: '1-on-1' },
  { id: '4', name: 'Strategy Room', participants: 0, status: 'empty', type: 'group' },
]

const SAMPLE_REQUESTS: MembershipRequest[] = [
  { name: 'Alex Turner', email: 'alex@example.com', gamertag: 'NeonBlade42', reason: 'Huge Xbox fan, want to join competitive team', status: 'pending' },
  { name: 'Jordan Rivers', email: 'jordan@example.com', gamertag: 'ShadowFox99', reason: 'Looking for a chill community to game with', status: 'pending' },
  { name: 'Casey Webb', email: 'casey@example.com', gamertag: 'PixelStorm', reason: 'Recommended by a current member', status: 'approved' },
]

const SAMPLE_NOTIFICATIONS: NotificationItem[] = [
  { id: '1', title: 'Weekly Tournament Schedule', type: 'Announcement', content: 'This week\'s tournaments include Halo Infinite on Tuesday at 8PM EST and Forza Motorsport on Thursday at 9PM EST. Sign up through the dashboard.', priority: 'high', requires_acknowledgment: false, acknowledged: false, created_at: '2025-02-20T10:00:00Z', summary: 'Tournament schedule for this week' },
  { id: '2', title: 'Code of Conduct Update', type: 'Contract', content: 'All members must review and agree to the updated Code of Conduct. Key changes include stricter anti-harassment policies and new guidelines for voice chat etiquette.', priority: 'high', requires_acknowledgment: true, acknowledged: false, created_at: '2025-02-19T14:00:00Z', summary: 'Updated Code of Conduct requires member acknowledgment' },
  { id: '3', title: 'Server Maintenance Notice', type: 'Rule', content: 'Club servers will undergo maintenance this Saturday from 2AM to 6AM EST. Please save your progress and expect brief disconnections during this window.', priority: 'medium', requires_acknowledgment: false, acknowledged: false, created_at: '2025-02-18T09:00:00Z', summary: 'Scheduled server maintenance Saturday morning' },
]

// ========== HELPERS ==========
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11)
}

function getPriorityColor(priority: string): string {
  switch (priority?.toLowerCase()) {
    case 'high': return 'bg-red-500/20 text-red-400 border-red-500/30'
    case 'medium': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    case 'low': return 'bg-green-500/20 text-green-400 border-green-500/30'
    default: return 'bg-muted text-muted-foreground'
  }
}

function getTypeColor(type: string): string {
  switch (type?.toLowerCase()) {
    case 'announcement': return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
    case 'contract': return 'bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30'
    case 'rule': return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    default: return 'bg-muted text-muted-foreground'
  }
}

function getStatusColor(status: string): string {
  switch (status?.toLowerCase()) {
    case 'pending': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    case 'approved': return 'bg-green-500/20 text-green-400 border-green-500/30'
    case 'denied': return 'bg-red-500/20 text-red-400 border-red-500/30'
    default: return 'bg-muted text-muted-foreground'
  }
}

function getProductPlaceholder(image: string): string {
  switch (image) {
    case 'hoodie': return 'bg-gradient-to-br from-purple-600/40 to-cyan-600/40'
    case 'controller': return 'bg-gradient-to-br from-green-600/40 to-blue-600/40'
    case 'tee': return 'bg-gradient-to-br from-cyan-600/40 to-fuchsia-600/40'
    case 'mousepad': return 'bg-gradient-to-br from-red-600/40 to-orange-600/40'
    case 'cap': return 'bg-gradient-to-br from-indigo-600/40 to-purple-600/40'
    case 'led': return 'bg-gradient-to-br from-yellow-600/40 to-pink-600/40'
    default: return 'bg-gradient-to-br from-gray-600/40 to-gray-500/40'
  }
}

// ========== ERROR BOUNDARY ==========
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========== SIDEBAR COMPONENT ==========
function Sidebar({ currentScreen, onNavigate, sidebarOpen, onCloseSidebar }: {
  currentScreen: ScreenType
  onNavigate: (screen: ScreenType) => void
  sidebarOpen: boolean
  onCloseSidebar: () => void
}) {
  const navItems: { id: ScreenType; label: string; icon: React.ReactNode }[] = [
    { id: 'landing', label: 'Home', icon: <HiHome className="w-5 h-5" /> },
    { id: 'dashboard', label: 'Dashboard', icon: <HiSquares2X2 className="w-5 h-5" /> },
    { id: 'video', label: 'Video Chat', icon: <IoVideocam className="w-5 h-5" /> },
    { id: 'store', label: 'Store', icon: <BiStore className="w-5 h-5" /> },
    { id: 'notifications', label: 'Notifications', icon: <HiBell className="w-5 h-5" /> },
    { id: 'admin', label: 'Admin Panel', icon: <HiShieldCheck className="w-5 h-5" /> },
  ]

  return (
    <>
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={onCloseSidebar} />
      )}
      <aside className={`fixed top-0 left-0 z-50 h-full w-64 glass-card border-r border-white/10 transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-gradient-to-br from-cyan-500 to-fuchsia-500 flex items-center justify-center neon-glow">
              <RiXboxFill className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-wide neon-text">REBEL SOCIETY</h1>
              <p className="text-xs text-muted-foreground tracking-widest">CLUB OF XBOX</p>
            </div>
          </div>
        </div>
        <nav className="p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => { onNavigate(item.id); onCloseSidebar() }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm font-medium tracking-wide transition-all duration-200 ${currentScreen === item.id ? 'bg-primary/15 text-primary neon-glow border border-primary/30' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="absolute bottom-4 left-4 right-4">
          <div className="glass-card rounded p-3">
            <p className="text-xs text-muted-foreground tracking-wide mb-2">AGENTS STATUS</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-muted-foreground truncate">Membership Manager</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-muted-foreground truncate">Merchandise Assistant</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-muted-foreground truncate">Notifications & Contracts</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

// ========== SCREEN: LANDING ==========
function LandingScreen({ onNavigate, sampleMode }: { onNavigate: (s: ScreenType) => void; sampleMode: boolean }) {
  const [formData, setFormData] = useState({ name: '', email: '', gamertag: '', reason: '' })
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [agentResponse, setAgentResponse] = useState<{ summary?: string; action_taken?: string } | null>(null)

  useEffect(() => {
    if (sampleMode) {
      setFormData({ name: 'Alex Turner', email: 'alex@example.com', gamertag: 'NeonBlade42', reason: 'Huge Xbox fan and competitive gamer looking to join the community' })
    } else {
      setFormData({ name: '', email: '', gamertag: '', reason: '' })
      setStatus(null)
      setAgentResponse(null)
    }
  }, [sampleMode])

  const handleSubmit = async () => {
    if (!formData.name || !formData.email || !formData.gamertag || !formData.reason) {
      setStatus({ type: 'error', message: 'Please fill in all fields.' })
      return
    }
    setLoading(true)
    setStatus(null)
    setAgentResponse(null)
    const message = `New membership request: Name: ${formData.name}, Email: ${formData.email}, Gamertag: ${formData.gamertag}, Reason: ${formData.reason}`
    const result = await callAIAgent(message, MEMBERSHIP_AGENT_ID)
    setLoading(false)
    if (result.success) {
      const data = result?.response?.result
      setAgentResponse({
        summary: data?.summary ?? '',
        action_taken: data?.action_taken ?? ''
      })
      setStatus({ type: 'success', message: 'Your access request has been submitted! We will review it shortly.' })
      setFormData({ name: '', email: '', gamertag: '', reason: '' })
    } else {
      setStatus({ type: 'error', message: result?.error ?? 'Failed to submit request. Please try again.' })
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="text-center mb-10">
        <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-cyan-500 to-fuchsia-500 flex items-center justify-center mx-auto mb-6 neon-glow">
          <RiXboxFill className="w-12 h-12 text-white" />
        </div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-wide neon-text mb-3">THE REBEL SOCIETY</h1>
        <h2 className="text-xl md:text-2xl font-medium tracking-widest neon-text-magenta mb-2">CLUB OF XBOX</h2>
        <p className="text-muted-foreground text-sm tracking-wide max-w-md mx-auto">An Exclusive Gaming Community. Join the rebellion and connect with elite Xbox gamers worldwide.</p>
      </div>

      <Card className="w-full max-w-lg glass-card border-white/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <HiUserPlus className="w-5 h-5 text-primary" />
            <span>Request Access</span>
          </CardTitle>
          <CardDescription className="text-muted-foreground text-xs tracking-wide">Fill in your details to request membership</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="name" className="text-xs tracking-wide mb-1.5 block">NAME</Label>
            <Input id="name" placeholder="Your full name" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="bg-input border-white/10 focus:border-primary/50" />
          </div>
          <div>
            <Label htmlFor="email" className="text-xs tracking-wide mb-1.5 block">EMAIL</Label>
            <Input id="email" type="email" placeholder="you@example.com" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="bg-input border-white/10 focus:border-primary/50" />
          </div>
          <div>
            <Label htmlFor="gamertag" className="text-xs tracking-wide mb-1.5 block">XBOX GAMERTAG</Label>
            <Input id="gamertag" placeholder="YourGamertag" value={formData.gamertag} onChange={(e) => setFormData(prev => ({ ...prev, gamertag: e.target.value }))} className="bg-input border-white/10 focus:border-primary/50" />
          </div>
          <div>
            <Label htmlFor="reason" className="text-xs tracking-wide mb-1.5 block">WHY DO YOU WANT TO JOIN?</Label>
            <Textarea id="reason" placeholder="Tell us why you want to be part of the Rebel Society..." value={formData.reason} onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))} rows={3} className="bg-input border-white/10 focus:border-primary/50" />
          </div>

          {status && (
            <div className={`rounded p-3 text-sm flex items-start gap-2 ${status.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
              {status.type === 'success' ? <HiCheck className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <HiExclamationTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
              <span>{status.message}</span>
            </div>
          )}

          {agentResponse && (agentResponse.summary || agentResponse.action_taken) && (
            <div className="bg-primary/5 border border-primary/20 rounded p-3 space-y-2">
              {agentResponse.summary && (
                <div className="text-sm">{renderMarkdown(agentResponse.summary)}</div>
              )}
              {agentResponse.action_taken && (
                <p className="text-xs text-muted-foreground">Action: {agentResponse.action_taken}</p>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button onClick={handleSubmit} disabled={loading} className="w-full neon-glow bg-primary text-primary-foreground hover:bg-primary/90">
            {loading ? (
              <span className="flex items-center gap-2"><HiArrowPath className="w-4 h-4 animate-spin" /> Submitting...</span>
            ) : (
              <span className="flex items-center gap-2"><HiUserPlus className="w-4 h-4" /> Request Access</span>
            )}
          </Button>
          <button onClick={() => onNavigate('dashboard')} className="text-sm text-primary hover:text-primary/80 transition-colors tracking-wide">
            Already a member? Enter Club
          </button>
        </CardFooter>
      </Card>
    </div>
  )
}

// ========== SCREEN: DASHBOARD ==========
function DashboardScreen({ onNavigate, sampleMode, memberTag }: { onNavigate: (s: ScreenType) => void; sampleMode: boolean; memberTag: string }) {
  const tiles = [
    { id: 'video' as ScreenType, label: 'Video Chat Hub', desc: 'Connect with fellow rebels in real-time', icon: <IoVideocam className="w-8 h-8" />, glow: 'neon-glow', color: 'from-cyan-500/20 to-blue-500/20', borderColor: 'border-cyan-500/30' },
    { id: 'store' as ScreenType, label: 'Merchandise Store', desc: 'Exclusive Rebel Society gear and accessories', icon: <BiStore className="w-8 h-8" />, glow: 'neon-glow-magenta', color: 'from-fuchsia-500/20 to-purple-500/20', borderColor: 'border-fuchsia-500/30' },
    { id: 'notifications' as ScreenType, label: 'Notifications', desc: 'Club announcements, contracts, and rules', icon: <IoNotifications className="w-8 h-8" />, glow: 'neon-glow-yellow', color: 'from-amber-500/20 to-yellow-500/20', borderColor: 'border-amber-500/30' },
    { id: 'dashboard' as ScreenType, label: 'Xbox Gaming', desc: 'Tournaments, leaderboards, and game nights', icon: <RiGamepadFill className="w-8 h-8" />, glow: 'neon-glow', color: 'from-green-500/20 to-emerald-500/20', borderColor: 'border-green-500/30' },
  ]

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-wide neon-text mb-1">Welcome back, {sampleMode ? 'NeonBlade42' : (memberTag || 'Rebel')}</h1>
        <p className="text-sm text-muted-foreground tracking-wide">Ready to dominate? Choose your destination.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {tiles.map((tile) => (
          <button
            key={tile.id + tile.label}
            onClick={() => { if (tile.label !== 'Xbox Gaming') onNavigate(tile.id) }}
            className={`glass-card rounded p-6 text-left transition-all duration-300 hover:scale-[1.02] hover:border-opacity-60 border ${tile.borderColor} ${tile.glow} group`}
          >
            <div className={`w-14 h-14 rounded bg-gradient-to-br ${tile.color} flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110`}>
              {tile.icon}
            </div>
            <h3 className="font-bold text-base tracking-wide mb-1">{tile.label}</h3>
            <p className="text-xs text-muted-foreground tracking-wide">{tile.desc}</p>
            <div className="mt-4 flex items-center gap-1 text-primary text-xs tracking-wide opacity-70 group-hover:opacity-100 transition-opacity">
              <span>{tile.label === 'Xbox Gaming' ? 'Coming soon' : 'Enter'}</span>
              <HiChevronRight className="w-3 h-3" />
            </div>
          </button>
        ))}
      </div>

      {sampleMode && (
        <Card className="mt-8 glass-card border-white/10">
          <CardHeader>
            <CardTitle className="text-sm tracking-wide flex items-center gap-2">
              <RiGamepadFill className="w-4 h-4 text-primary" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <span className="w-2 h-2 rounded-full bg-green-400" />
                <span className="text-muted-foreground">You joined the Halo Infinite tournament lobby</span>
                <span className="ml-auto text-xs text-muted-foreground">2h ago</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="w-2 h-2 rounded-full bg-fuchsia-400" />
                <span className="text-muted-foreground">New merch drop: Limited Edition Controller Skin</span>
                <span className="ml-auto text-xs text-muted-foreground">5h ago</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span className="text-muted-foreground">Club rules updated - review required</span>
                <span className="ml-auto text-xs text-muted-foreground">1d ago</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ========== SCREEN: VIDEO CHAT HUB ==========
function VideoChatScreen({ sampleMode }: { sampleMode: boolean }) {
  const [selectedRoom, setSelectedRoom] = useState<string | null>(sampleMode ? '1' : null)
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const rooms = sampleMode ? SAMPLE_ROOMS : []

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold tracking-wide neon-text">Video Chat Hub</h1>
          <p className="text-xs text-muted-foreground tracking-wide">Connect face-to-face with fellow rebels</p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm" className="neon-glow bg-primary text-primary-foreground">
              <HiPlus className="w-4 h-4 mr-1" /> Create Room
            </Button>
          </DialogTrigger>
          <DialogContent className="glass-card border-white/10">
            <DialogHeader>
              <DialogTitle>Create a Room</DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">Set up a new video chat room for the club</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">ROOM NAME</Label>
                <Input placeholder="e.g., Tournament Strategy" className="bg-input border-white/10" />
              </div>
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">ROOM TYPE</Label>
                <Select defaultValue="group">
                  <SelectTrigger className="bg-input border-white/10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="group">Group Chat</SelectItem>
                    <SelectItem value="1-on-1">1-on-1</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button className="neon-glow bg-primary text-primary-foreground">Create Room</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Room List */}
        <div className="lg:col-span-1">
          <Card className="glass-card border-white/10">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm tracking-wide">Rooms</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {rooms.length === 0 ? (
                <div className="text-center py-8">
                  <IoVideocam className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No active rooms</p>
                  <p className="text-xs text-muted-foreground">Enable sample data or create a room</p>
                </div>
              ) : (
                rooms.map((room) => (
                  <button
                    key={room.id}
                    onClick={() => setSelectedRoom(room.id)}
                    className={`w-full text-left rounded p-3 transition-all duration-200 ${selectedRoom === room.id ? 'bg-primary/15 border border-primary/30 neon-glow' : 'bg-white/5 border border-white/5 hover:border-white/10'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium tracking-wide">{room.name}</span>
                      <Badge variant="outline" className={`text-xs ${room.status === 'active' ? 'border-green-500/30 text-green-400' : 'border-muted text-muted-foreground'}`}>
                        {room.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <HiUsers className="w-3 h-3" />
                      <span>{room.participants} participants</span>
                      <span className="ml-auto">{room.type}</span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Video Viewport */}
        <div className="lg:col-span-2">
          <Card className="glass-card border-white/10">
            <CardContent className="p-0">
              {selectedRoom ? (
                <div>
                  <div className="aspect-video bg-gradient-to-br from-muted/50 to-muted/30 rounded-t flex items-center justify-center relative">
                    <div className="text-center">
                      <HiVideoCamera className="w-16 h-16 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">Video Preview</p>
                      <p className="text-xs text-muted-foreground/60">Camera feed would appear here</p>
                    </div>
                    {/* Participant thumbnails */}
                    {sampleMode && (
                      <div className="absolute top-3 right-3 space-y-2">
                        {['NB', 'SF', 'PS'].map((initials, idx) => (
                          <div key={idx} className="w-16 h-12 rounded bg-muted/60 border border-white/10 flex items-center justify-center">
                            <span className="text-xs font-mono text-muted-foreground">{initials}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Controls */}
                  <div className="p-4 flex items-center justify-center gap-3">
                    <Button size="sm" variant={isMuted ? 'destructive' : 'outline'} onClick={() => setIsMuted(!isMuted)} className="rounded-full w-10 h-10 p-0">
                      {isMuted ? <HiXMark className="w-4 h-4" /> : <HiMicrophone className="w-4 h-4" />}
                    </Button>
                    <Button size="sm" variant={isCameraOff ? 'destructive' : 'outline'} onClick={() => setIsCameraOff(!isCameraOff)} className="rounded-full w-10 h-10 p-0">
                      {isCameraOff ? <HiXMark className="w-4 h-4" /> : <HiVideoCamera className="w-4 h-4" />}
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-full w-10 h-10 p-0">
                      <HiComputerDesktop className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="destructive" className="rounded-full w-10 h-10 p-0">
                      <HiPhone className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="aspect-video flex items-center justify-center">
                  <div className="text-center">
                    <IoVideocam className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">Select a room to join</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">or create a new one</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ========== SCREEN: MERCHANDISE STORE ==========
function MerchandiseStoreScreen({ sampleMode }: { sampleMode: boolean }) {
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [cartCount, setCartCount] = useState(0)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const products = sampleMode ? SAMPLE_PRODUCTS : []

  const filteredProducts = products.filter(p => {
    if (categoryFilter !== 'all' && p.category.toLowerCase() !== categoryFilter) return false
    if (availableOnly && !p.available) return false
    return true
  })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const handleSendChat = async () => {
    if (!chatInput.trim()) return
    const userMessage = chatInput.trim()
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', content: userMessage }])
    setChatLoading(true)

    const result = await callAIAgent(userMessage, MERCHANDISE_AGENT_ID)
    setChatLoading(false)

    if (result.success) {
      const data = result?.response?.result
      const answer = data?.answer ?? data?.text ?? result?.response?.message ?? 'No response received.'
      const mentionedProducts = Array.isArray(data?.products_mentioned) ? data.products_mentioned : []
      const followUp = data?.follow_up_suggestion ?? ''
      setChatMessages(prev => [...prev, { role: 'assistant', content: answer, products: mentionedProducts, followUp }])
    } else {
      setChatMessages(prev => [...prev, { role: 'assistant', content: result?.error ?? 'Something went wrong. Please try again.' }])
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold tracking-wide neon-text-magenta">Merchandise Store</h1>
          <p className="text-xs text-muted-foreground tracking-wide">Exclusive Rebel Society gear</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setChatOpen(!chatOpen)} className="relative p-2 rounded border border-white/10 bg-white/5 hover:bg-white/10 transition-colors">
            <HiChatBubbleLeftRight className="w-5 h-5 text-primary" />
          </button>
          <div className="relative p-2 rounded border border-white/10 bg-white/5">
            <FiShoppingCart className="w-5 h-5 text-foreground" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-fuchsia-500 rounded-full text-xs flex items-center justify-center text-white">{cartCount}</span>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-40 bg-input border-white/10 text-sm">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="apparel">Apparel</SelectItem>
            <SelectItem value="accessories">Accessories</SelectItem>
            <SelectItem value="gear">Gear</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Switch id="available" checked={availableOnly} onCheckedChange={setAvailableOnly} />
          <Label htmlFor="available" className="text-xs tracking-wide">In Stock Only</Label>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Product Grid */}
        <div className={`flex-1 transition-all duration-300 ${chatOpen ? 'lg:mr-80' : ''}`}>
          {filteredProducts.length === 0 ? (
            <div className="text-center py-16">
              <BiStore className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No products to display</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Enable sample data to browse the catalog</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((product) => (
                <Card key={product.id} className="glass-card border-white/10 overflow-hidden group hover:border-fuchsia-500/30 transition-all duration-300 hover:neon-glow-magenta">
                  <div className={`h-40 ${getProductPlaceholder(product.image)} flex items-center justify-center`}>
                    <BiStore className="w-10 h-10 text-white/30 group-hover:scale-110 transition-transform duration-300" />
                  </div>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-sm tracking-wide">{product.name}</h3>
                      <Badge variant="outline" className={`text-xs ml-2 ${product.available ? 'border-green-500/30 text-green-400' : 'border-red-500/30 text-red-400'}`}>
                        {product.available ? 'In Stock' : 'Sold Out'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">{product.category}</p>
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-lg font-bold neon-text-magenta">{product.price}</span>
                      <Button
                        size="sm"
                        disabled={!product.available}
                        onClick={() => setCartCount(prev => prev + 1)}
                        className="neon-glow-magenta bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 hover:bg-fuchsia-500/30"
                      >
                        <FiShoppingCart className="w-3 h-3 mr-1" /> Buy
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Chat Panel */}
        {chatOpen && (
          <div className="fixed right-0 top-0 h-full w-80 glass-card border-l border-white/10 z-30 flex flex-col lg:right-0">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HiChatBubbleLeftRight className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium tracking-wide">Merch Assistant</span>
              </div>
              <button onClick={() => setChatOpen(false)}>
                <HiXMark className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
            <ScrollArea className="flex-1 p-4">
              {chatMessages.length === 0 && (
                <div className="text-center py-8">
                  <HiChatBubbleLeftRight className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">Ask about products, pricing, sizes, and availability</p>
                </div>
              )}
              <div className="space-y-3">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[90%] rounded p-3 text-sm ${msg.role === 'user' ? 'bg-primary/20 border border-primary/30 text-foreground' : 'bg-white/5 border border-white/10'}`}>
                      {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                      {Array.isArray(msg.products) && msg.products.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {msg.products.map((p, pi) => (
                            <div key={pi} className="bg-white/5 rounded p-2 text-xs border border-white/5">
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{p?.name ?? 'Unknown'}</span>
                                <Badge variant="outline" className={`text-[10px] ${p?.available ? 'border-green-500/30 text-green-400' : 'border-red-500/30 text-red-400'}`}>
                                  {p?.available ? 'Available' : 'Unavailable'}
                                </Badge>
                              </div>
                              <span className="text-muted-foreground">{p?.price ?? 'N/A'}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.followUp && (
                        <p className="mt-2 text-xs text-primary/70 italic">{msg.followUp}</p>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white/5 border border-white/10 rounded p-3">
                      <div className="flex items-center gap-2">
                        <HiArrowPath className="w-3 h-3 animate-spin text-primary" />
                        <span className="text-xs text-muted-foreground">Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div ref={chatEndRef} />
            </ScrollArea>
            <div className="p-3 border-t border-white/10">
              <div className="flex gap-2">
                <Input
                  placeholder="Ask about merch..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendChat() } }}
                  className="bg-input border-white/10 text-sm"
                />
                <Button size="sm" onClick={handleSendChat} disabled={chatLoading || !chatInput.trim()} className="neon-glow bg-primary text-primary-foreground px-3">
                  <FiSend className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ========== SCREEN: NOTIFICATIONS & CONTRACTS ==========
function NotificationsScreen({ sampleMode, notifications }: { sampleMode: boolean; notifications: NotificationItem[] }) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [acknowledgedIds, setAcknowledgedIds] = useState<Set<string>>(new Set())

  const displayNotifications = sampleMode ? [...SAMPLE_NOTIFICATIONS, ...notifications] : notifications

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleAcknowledge = (id: string) => {
    setAcknowledgedIds(prev => new Set(prev).add(id))
  }

  const pinnedItems = displayNotifications.filter(n => n.requires_acknowledgment && !acknowledgedIds.has(n.id))
  const regularItems = displayNotifications.filter(n => !n.requires_acknowledgment || acknowledgedIds.has(n.id))

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-wide neon-text-magenta flex items-center gap-2">
          <IoNotifications className="w-5 h-5" />
          Notifications & Contracts
        </h1>
        <p className="text-xs text-muted-foreground tracking-wide mt-1">Club announcements, contracts, and rules</p>
      </div>

      {/* Pinned Contracts */}
      {pinnedItems.length > 0 && (
        <div className="mb-6">
          <p className="text-xs font-medium tracking-widest text-fuchsia-400 mb-3">REQUIRES YOUR ACKNOWLEDGMENT</p>
          <div className="space-y-3">
            {pinnedItems.map((notif) => (
              <Card key={notif.id} className="glass-card border-fuchsia-500/30 neon-glow-magenta">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={getTypeColor(notif.type)}>{notif.type}</Badge>
                      <Badge variant="outline" className={getPriorityColor(notif.priority)}>{notif.priority}</Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">{notif.created_at ? new Date(notif.created_at).toLocaleDateString() : ''}</span>
                  </div>
                  <h3 className="font-medium text-sm tracking-wide mb-2">{notif.title}</h3>
                  <div className="text-sm text-muted-foreground mb-3">{renderMarkdown(notif.content)}</div>
                  {notif.summary && <p className="text-xs text-muted-foreground/70 italic mb-3">{notif.summary}</p>}
                  <Button size="sm" onClick={() => handleAcknowledge(notif.id)} className="neon-glow-magenta bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 hover:bg-fuchsia-500/30">
                    <HiCheck className="w-3 h-3 mr-1" /> Acknowledge
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <Separator className="my-6 bg-white/10" />
        </div>
      )}

      {/* Regular Notifications */}
      {regularItems.length === 0 && pinnedItems.length === 0 ? (
        <div className="text-center py-16">
          <IoNotifications className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No notifications posted yet</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Enable sample data or check the Admin Panel to create notifications</p>
        </div>
      ) : (
        <div className="space-y-3">
          {regularItems.map((notif) => (
            <Card key={notif.id} className="glass-card border-white/10 hover:border-white/20 transition-colors">
              <CardContent className="p-4">
                <button onClick={() => toggleExpand(notif.id)} className="w-full text-left">
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className={getTypeColor(notif.type)}>{notif.type}</Badge>
                      <Badge variant="outline" className={getPriorityColor(notif.priority)}>{notif.priority}</Badge>
                      {acknowledgedIds.has(notif.id) && (
                        <Badge variant="outline" className="border-green-500/30 text-green-400 text-xs"><HiCheck className="w-3 h-3 mr-0.5" /> Acknowledged</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{notif.created_at ? new Date(notif.created_at).toLocaleDateString() : ''}</span>
                      {expandedIds.has(notif.id) ? <HiChevronUp className="w-4 h-4 text-muted-foreground" /> : <HiChevronDown className="w-4 h-4 text-muted-foreground" />}
                    </div>
                  </div>
                  <h3 className="font-medium text-sm tracking-wide">{notif.title}</h3>
                </button>
                {expandedIds.has(notif.id) && (
                  <div className="mt-3 pt-3 border-t border-white/5">
                    <div className="text-sm text-muted-foreground">{renderMarkdown(notif.content)}</div>
                    {notif.summary && <p className="text-xs text-muted-foreground/70 italic mt-2">{notif.summary}</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ========== SCREEN: ADMIN PANEL ==========
function AdminScreen({ sampleMode, onPublishNotification }: { sampleMode: boolean; onPublishNotification: (notif: NotificationItem) => void }) {
  // Membership tab state
  const [membershipLoading, setMembershipLoading] = useState(false)
  const [requests, setRequests] = useState<MembershipRequest[]>([])
  const [membershipSummary, setMembershipSummary] = useState('')
  const [membershipError, setMembershipError] = useState('')
  const [processingRequest, setProcessingRequest] = useState<string | null>(null)
  const [requestStatuses, setRequestStatuses] = useState<Record<string, { type: 'success' | 'error'; message: string }>>({})

  // Notifications tab state
  const [notifTitle, setNotifTitle] = useState('')
  const [notifContent, setNotifContent] = useState('')
  const [notifType, setNotifType] = useState('Announcement')
  const [draftLoading, setDraftLoading] = useState(false)
  const [draftedNotif, setDraftedNotif] = useState<{ title: string; type: string; content: string; priority: string; requires_acknowledgment: boolean; summary: string } | null>(null)
  const [draftError, setDraftError] = useState('')
  const [publishedNotifs, setPublishedNotifs] = useState<NotificationItem[]>([])

  // KB tab state
  const [kbDocuments, setKbDocuments] = useState<Array<{ fileName: string; fileType?: string; status?: string; id?: string }>>([])
  const [kbLoading, setKbLoading] = useState(false)
  const [kbError, setKbError] = useState('')
  const [kbSuccess, setKbSuccess] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (sampleMode) {
      setRequests(SAMPLE_REQUESTS)
    } else {
      setRequests([])
    }
  }, [sampleMode])

  // Load KB documents on mount
  useEffect(() => {
    loadDocuments()
  }, [])

  const loadDocuments = async () => {
    setKbLoading(true)
    setKbError('')
    const result = await getDocuments(RAG_ID)
    setKbLoading(false)
    if (result.success) {
      setKbDocuments(Array.isArray(result.documents) ? result.documents : [])
    } else {
      setKbError(result?.error ?? 'Failed to load documents')
    }
  }

  const handleProcessRequests = async () => {
    setMembershipLoading(true)
    setMembershipError('')
    setMembershipSummary('')
    const result = await callAIAgent('Fetch and process all pending membership requests from Gmail', MEMBERSHIP_AGENT_ID)
    setMembershipLoading(false)
    if (result.success) {
      const data = result?.response?.result
      const fetchedRequests = Array.isArray(data?.requests) ? data.requests : []
      if (fetchedRequests.length > 0) {
        setRequests(fetchedRequests)
      }
      setMembershipSummary(data?.summary ?? data?.action_taken ?? '')
    } else {
      setMembershipError(result?.error ?? 'Failed to process requests.')
    }
  }

  const handleApprove = async (req: MembershipRequest) => {
    const key = `${req.email}-${req.gamertag}`
    setProcessingRequest(key)
    const message = `Approve membership for ${req.name} at ${req.email} with gamertag ${req.gamertag}. Send them a welcome email.`
    const result = await callAIAgent(message, MEMBERSHIP_AGENT_ID)
    setProcessingRequest(null)
    if (result.success) {
      setRequests(prev => prev.map(r => r.email === req.email ? { ...r, status: 'approved' } : r))
      const data = result?.response?.result
      setRequestStatuses(prev => ({ ...prev, [key]: { type: 'success', message: data?.action_taken ?? data?.summary ?? 'Approved successfully' } }))
    } else {
      setRequestStatuses(prev => ({ ...prev, [key]: { type: 'error', message: result?.error ?? 'Failed to approve' } }))
    }
  }

  const handleDeny = async (req: MembershipRequest) => {
    const key = `${req.email}-${req.gamertag}`
    setProcessingRequest(key)
    const message = `Deny membership for ${req.name} at ${req.email}. Send them a respectful denial email.`
    const result = await callAIAgent(message, MEMBERSHIP_AGENT_ID)
    setProcessingRequest(null)
    if (result.success) {
      setRequests(prev => prev.map(r => r.email === req.email ? { ...r, status: 'denied' } : r))
      const data = result?.response?.result
      setRequestStatuses(prev => ({ ...prev, [key]: { type: 'success', message: data?.action_taken ?? data?.summary ?? 'Denied successfully' } }))
    } else {
      setRequestStatuses(prev => ({ ...prev, [key]: { type: 'error', message: result?.error ?? 'Failed to deny' } }))
    }
  }

  const handleDraftNotification = async () => {
    if (!notifTitle.trim()) {
      setDraftError('Please enter a topic/title.')
      return
    }
    setDraftLoading(true)
    setDraftError('')
    setDraftedNotif(null)
    const message = `Draft a club ${notifType.toLowerCase()} about: ${notifTitle}. ${notifContent ? `Additional context: ${notifContent}` : ''}`
    const result = await callAIAgent(message, NOTIFICATIONS_AGENT_ID)
    setDraftLoading(false)
    if (result.success) {
      const data = result?.response?.result
      setDraftedNotif({
        title: data?.title ?? notifTitle,
        type: data?.type ?? notifType,
        content: data?.content ?? '',
        priority: data?.priority ?? 'medium',
        requires_acknowledgment: data?.requires_acknowledgment ?? false,
        summary: data?.summary ?? '',
      })
    } else {
      setDraftError(result?.error ?? 'Failed to draft notification.')
    }
  }

  const handlePublish = () => {
    if (!draftedNotif) return
    const newNotif: NotificationItem = {
      id: generateId(),
      title: draftedNotif.title,
      type: draftedNotif.type,
      content: draftedNotif.content,
      priority: draftedNotif.priority,
      requires_acknowledgment: draftedNotif.requires_acknowledgment,
      summary: draftedNotif.summary,
      acknowledged: false,
      created_at: new Date().toISOString(),
    }
    setPublishedNotifs(prev => [newNotif, ...prev])
    onPublishNotification(newNotif)
    setDraftedNotif(null)
    setNotifTitle('')
    setNotifContent('')
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setKbLoading(true)
    setKbError('')
    setKbSuccess('')
    const result = await uploadAndTrainDocument(RAG_ID, file)
    setKbLoading(false)
    if (result.success) {
      setKbSuccess(`"${result?.fileName ?? file.name}" uploaded and training started.`)
      await loadDocuments()
    } else {
      setKbError(result?.error ?? 'Failed to upload document')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDeleteDocument = async (fileName: string) => {
    setKbLoading(true)
    setKbError('')
    const result = await deleteDocuments(RAG_ID, [fileName])
    setKbLoading(false)
    if (result.success) {
      setKbDocuments(prev => prev.filter(d => d.fileName !== fileName))
    } else {
      setKbError(result?.error ?? 'Failed to delete document')
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-wide neon-text flex items-center gap-2">
          <HiShieldCheck className="w-5 h-5" />
          Admin Panel
        </h1>
        <p className="text-xs text-muted-foreground tracking-wide mt-1">Manage members, notifications, and store configuration</p>
      </div>

      <Tabs defaultValue="membership" className="space-y-6">
        <TabsList className="bg-muted/50 border border-white/10">
          <TabsTrigger value="membership" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary text-xs tracking-wide">Membership Queue</TabsTrigger>
          <TabsTrigger value="notifications" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary text-xs tracking-wide">Notifications</TabsTrigger>
          <TabsTrigger value="store" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary text-xs tracking-wide">Store / KB</TabsTrigger>
        </TabsList>

        {/* TAB: Membership Queue */}
        <TabsContent value="membership" className="space-y-4">
          <Card className="glass-card border-white/10">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-medium text-sm tracking-wide">Process Membership Requests</h3>
                  <p className="text-xs text-muted-foreground">Fetch pending requests from Gmail and manage approvals</p>
                </div>
                <Button onClick={handleProcessRequests} disabled={membershipLoading} className="neon-glow bg-primary text-primary-foreground">
                  {membershipLoading ? (
                    <span className="flex items-center gap-2"><HiArrowPath className="w-4 h-4 animate-spin" /> Processing...</span>
                  ) : (
                    <span className="flex items-center gap-2"><HiArrowPath className="w-4 h-4" /> Process Requests</span>
                  )}
                </Button>
              </div>

              {membershipError && (
                <div className="bg-red-500/10 text-red-400 border border-red-500/20 rounded p-3 text-sm flex items-center gap-2 mb-4">
                  <HiExclamationTriangle className="w-4 h-4 flex-shrink-0" />
                  {membershipError}
                </div>
              )}

              {membershipSummary && (
                <div className="bg-primary/5 border border-primary/20 rounded p-3 mb-4">
                  <div className="text-sm">{renderMarkdown(membershipSummary)}</div>
                </div>
              )}

              {membershipLoading && (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="bg-white/5 rounded p-4 space-y-2">
                      <Skeleton className="h-4 w-1/3 bg-white/10" />
                      <Skeleton className="h-3 w-2/3 bg-white/10" />
                      <Skeleton className="h-3 w-1/2 bg-white/10" />
                    </div>
                  ))}
                </div>
              )}

              {!membershipLoading && requests.length === 0 && (
                <div className="text-center py-8">
                  <HiUserPlus className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No membership requests</p>
                  <p className="text-xs text-muted-foreground/60">Click "Process Requests" or enable sample data</p>
                </div>
              )}

              <div className="space-y-3">
                {requests.map((req, idx) => {
                  const key = `${req.email}-${req.gamertag}`
                  const isProcessing = processingRequest === key
                  const statusMsg = requestStatuses[key]
                  return (
                    <Card key={idx} className="bg-white/5 border-white/10">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h4 className="font-medium text-sm tracking-wide">{req.name ?? 'Unknown'}</h4>
                            <p className="text-xs text-muted-foreground">{req.email ?? 'N/A'}</p>
                          </div>
                          <Badge variant="outline" className={getStatusColor(req.status ?? 'pending')}>
                            {req.status ?? 'pending'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <RiGamepadFill className="w-3 h-3 text-primary" />
                          <span className="text-xs text-primary font-mono tracking-wide">{req.gamertag ?? 'N/A'}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mb-3">{req.reason ?? 'No reason provided'}</p>

                        {statusMsg && (
                          <div className={`rounded p-2 text-xs flex items-center gap-1.5 mb-3 ${statusMsg.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                            {statusMsg.type === 'success' ? <HiCheck className="w-3 h-3" /> : <HiExclamationTriangle className="w-3 h-3" />}
                            {statusMsg.message}
                          </div>
                        )}

                        {(req.status ?? 'pending') === 'pending' && (
                          <div className="flex items-center gap-2">
                            <Button size="sm" onClick={() => handleApprove(req)} disabled={isProcessing} className="bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30">
                              {isProcessing ? <HiArrowPath className="w-3 h-3 animate-spin mr-1" /> : <HiCheck className="w-3 h-3 mr-1" />}
                              Approve
                            </Button>
                            <Button size="sm" onClick={() => handleDeny(req)} disabled={isProcessing} className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30">
                              {isProcessing ? <HiArrowPath className="w-3 h-3 animate-spin mr-1" /> : <HiXMark className="w-3 h-3 mr-1" />}
                              Deny
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB: Notifications */}
        <TabsContent value="notifications" className="space-y-4">
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide">Create Notification</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">Draft announcements, contracts, or rules with AI assistance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">TOPIC / TITLE</Label>
                <Input placeholder="e.g., Weekly Tournament Schedule" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} className="bg-input border-white/10" />
              </div>
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">CONTENT / INSTRUCTIONS (optional)</Label>
                <Textarea placeholder="Additional context or details for the AI to use when drafting..." value={notifContent} onChange={(e) => setNotifContent(e.target.value)} rows={3} className="bg-input border-white/10" />
              </div>
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">TYPE</Label>
                <Select value={notifType} onValueChange={setNotifType}>
                  <SelectTrigger className="bg-input border-white/10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Announcement">Announcement</SelectItem>
                    <SelectItem value="Contract">Contract</SelectItem>
                    <SelectItem value="Rule">Rule</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button onClick={handleDraftNotification} disabled={draftLoading} className="neon-glow bg-primary text-primary-foreground">
                {draftLoading ? (
                  <span className="flex items-center gap-2"><HiArrowPath className="w-4 h-4 animate-spin" /> Drafting...</span>
                ) : (
                  <span className="flex items-center gap-2"><HiDocumentText className="w-4 h-4" /> Draft with AI</span>
                )}
              </Button>

              {draftError && (
                <div className="bg-red-500/10 text-red-400 border border-red-500/20 rounded p-3 text-sm flex items-center gap-2">
                  <HiExclamationTriangle className="w-4 h-4 flex-shrink-0" />
                  {draftError}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Drafted notification preview */}
          {draftedNotif && (
            <Card className="glass-card border-primary/30 neon-glow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm tracking-wide">AI Draft Preview</CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline" className={getTypeColor(draftedNotif.type)}>{draftedNotif.type}</Badge>
                    <Badge variant="outline" className={getPriorityColor(draftedNotif.priority)}>{draftedNotif.priority}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground tracking-wide mb-1">TITLE</p>
                  <p className="text-sm font-medium">{draftedNotif.title}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground tracking-wide mb-1">CONTENT</p>
                  <div className="text-sm text-muted-foreground">{renderMarkdown(draftedNotif.content)}</div>
                </div>
                {draftedNotif.summary && (
                  <div>
                    <p className="text-xs text-muted-foreground tracking-wide mb-1">SUMMARY</p>
                    <p className="text-xs text-muted-foreground italic">{draftedNotif.summary}</p>
                  </div>
                )}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <HiInformationCircle className="w-3 h-3" />
                  <span>Requires acknowledgment: {draftedNotif.requires_acknowledgment ? 'Yes' : 'No'}</span>
                </div>
              </CardContent>
              <CardFooter className="flex gap-2">
                <Button onClick={handlePublish} className="neon-glow bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30">
                  <HiCheck className="w-4 h-4 mr-1" /> Publish
                </Button>
                <Button variant="outline" onClick={() => setDraftedNotif(null)} className="border-white/10 text-muted-foreground hover:text-foreground">
                  <HiXMark className="w-4 h-4 mr-1" /> Discard
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* Published list */}
          {publishedNotifs.length > 0 && (
            <div>
              <p className="text-xs font-medium tracking-widest text-muted-foreground mb-3">PUBLISHED NOTIFICATIONS</p>
              <div className="space-y-2">
                {publishedNotifs.map((notif) => (
                  <Card key={notif.id} className="bg-white/5 border-white/10">
                    <CardContent className="p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={getTypeColor(notif.type)}>{notif.type}</Badge>
                        <span className="text-sm font-medium tracking-wide">{notif.title}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{notif.created_at ? new Date(notif.created_at).toLocaleDateString() : ''}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB: Store Config / Knowledge Base */}
        <TabsContent value="store" className="space-y-4">
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-sm tracking-wide flex items-center gap-2">
                <HiDocumentText className="w-4 h-4 text-primary" />
                Knowledge Base Management
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">Upload product catalogs and store documents for the Merchandise Assistant</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs tracking-wide mb-1.5 block">UPLOAD DOCUMENT</Label>
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="kb-upload"
                  />
                  <Button onClick={() => fileInputRef.current?.click()} disabled={kbLoading} variant="outline" className="border-white/10 hover:border-primary/30">
                    <HiArrowUpTray className="w-4 h-4 mr-2" />
                    {kbLoading ? 'Uploading...' : 'Choose File'}
                  </Button>
                  <span className="text-xs text-muted-foreground">Accepts PDF, DOCX, TXT</span>
                </div>
              </div>

              {kbError && (
                <div className="bg-red-500/10 text-red-400 border border-red-500/20 rounded p-3 text-sm flex items-center gap-2">
                  <HiExclamationTriangle className="w-4 h-4 flex-shrink-0" />
                  {kbError}
                </div>
              )}

              {kbSuccess && (
                <div className="bg-green-500/10 text-green-400 border border-green-500/20 rounded p-3 text-sm flex items-center gap-2">
                  <HiCheck className="w-4 h-4 flex-shrink-0" />
                  {kbSuccess}
                </div>
              )}

              <Separator className="bg-white/10" />

              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs tracking-wide font-medium">UPLOADED DOCUMENTS</p>
                  <Button size="sm" variant="outline" onClick={loadDocuments} disabled={kbLoading} className="border-white/10 text-xs">
                    <HiArrowPath className={`w-3 h-3 mr-1 ${kbLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                </div>

                {kbLoading && kbDocuments.length === 0 && (
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full bg-white/10" />
                    <Skeleton className="h-10 w-full bg-white/10" />
                  </div>
                )}

                {!kbLoading && kbDocuments.length === 0 && (
                  <div className="text-center py-6">
                    <HiDocumentText className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">No documents uploaded yet</p>
                  </div>
                )}

                <div className="space-y-2">
                  {kbDocuments.map((doc, idx) => (
                    <div key={doc?.id ?? idx} className="bg-white/5 border border-white/10 rounded p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <HiDocumentText className="w-4 h-4 text-primary" />
                        <div>
                          <p className="text-sm font-medium tracking-wide">{doc?.fileName ?? 'Untitled'}</p>
                          <p className="text-xs text-muted-foreground">{doc?.fileType ?? 'unknown'} {doc?.status ? `- ${doc.status}` : ''}</p>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => { if (doc?.fileName) handleDeleteDocument(doc.fileName) }} className="border-red-500/30 text-red-400 hover:bg-red-500/10">
                        <HiTrash className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ========== MAIN PAGE ==========
export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('landing')
  const [sampleMode, setSampleMode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [memberTag, setMemberTag] = useState('')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const handleNavigate = useCallback((screen: ScreenType) => {
    setCurrentScreen(screen)
  }, [])

  const handlePublishNotification = useCallback((notif: NotificationItem) => {
    setNotifications(prev => [notif, ...prev])
  }, [])

  const showSidebar = currentScreen !== 'landing'

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground font-sans">
        {/* Top Bar */}
        {showSidebar && (
          <header className="fixed top-0 left-0 right-0 z-30 h-14 glass-card border-b border-white/10 flex items-center px-4 lg:pl-[17rem]">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden mr-3 p-1.5 rounded hover:bg-white/10 transition-colors">
              <HiBars3 className="w-5 h-5" />
            </button>
            <div className="flex-1" />
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs tracking-wide text-muted-foreground">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
            </div>
          </header>
        )}

        {/* Landing top-right sample toggle */}
        {!showSidebar && (
          <div className="fixed top-4 right-4 z-30 flex items-center gap-2 glass-card rounded-full px-3 py-1.5 border border-white/10">
            <Label htmlFor="sample-toggle-landing" className="text-xs tracking-wide text-muted-foreground">Sample Data</Label>
            <Switch id="sample-toggle-landing" checked={sampleMode} onCheckedChange={setSampleMode} />
          </div>
        )}

        {/* Sidebar */}
        {showSidebar && (
          <Sidebar
            currentScreen={currentScreen}
            onNavigate={handleNavigate}
            sidebarOpen={sidebarOpen}
            onCloseSidebar={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <main className={`transition-all duration-300 ${showSidebar ? 'lg:ml-64 pt-14' : ''}`}>
          {currentScreen === 'landing' && (
            <LandingScreen onNavigate={handleNavigate} sampleMode={sampleMode} />
          )}
          {currentScreen === 'dashboard' && (
            <DashboardScreen onNavigate={handleNavigate} sampleMode={sampleMode} memberTag={memberTag} />
          )}
          {currentScreen === 'video' && (
            <VideoChatScreen sampleMode={sampleMode} />
          )}
          {currentScreen === 'store' && (
            <MerchandiseStoreScreen sampleMode={sampleMode} />
          )}
          {currentScreen === 'notifications' && (
            <NotificationsScreen sampleMode={sampleMode} notifications={notifications} />
          )}
          {currentScreen === 'admin' && (
            <AdminScreen sampleMode={sampleMode} onPublishNotification={handlePublishNotification} />
          )}
        </main>
      </div>
    </ErrorBoundary>
  )
}
