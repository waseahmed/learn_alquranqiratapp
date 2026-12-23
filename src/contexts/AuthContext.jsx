import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { supabase, supabaseConfigured } from '../services/supabase'

const AuthContext = createContext(null)
const SESSION_WAIT_MS = 4000

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      window.setTimeout(() => resolve({ timedOut: true }), ms)
    }),
  ])
}

async function fetchProfile(userId) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, active, avatar_url')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    console.warn('Could not load profile:', error.message)
    return null
  }
  return data
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    if (!user?.id) {
      setProfile(null)
      return null
    }
    const p = await fetchProfile(user.id)
    setProfile(p)
    return p
  }, [user?.id])

  useEffect(() => {
    let mounted = true

    if (!supabaseConfigured || !supabase) {
      setLoading(false)
      return undefined
    }

    async function init() {
      try {
        const result = await withTimeout(supabase.auth.getSession(), SESSION_WAIT_MS)
        if (!mounted) return
        if (result?.timedOut) {
          console.warn('Auth session check timed out; showing the portal anyway.')
          setUser(null)
          setProfile(null)
          return
        }
        const sessionUser = result?.data?.session?.user ?? null
        setUser(sessionUser)
        if (sessionUser) {
          const p = await fetchProfile(sessionUser.id)
          if (mounted) setProfile(p)
        } else {
          setProfile(null)
        }
      } catch (err) {
        console.warn('Auth session check failed:', err?.message || err)
        if (mounted) {
          setUser(null)
          setProfile(null)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    init()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null
      setUser(sessionUser)
      setLoading(false)
      if (!sessionUser) {
        setProfile(null)
        return
      }
      // Do not await inside this callback — it deadlocks the auth client.
      window.setTimeout(() => {
        fetchProfile(sessionUser.id).then((p) => {
          if (mounted) setProfile(p)
        })
      }, 0)
    })

    return () => {
      mounted = false
      sub?.subscription?.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return { error: new Error('Supabase is not configured. Check environment variables.') }
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    return { data, error }
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }, [])

  const role =
    user?.email?.toLowerCase() === 'wasim@alquranqiratacademy.com'
      ? 'admin'
      : (profile?.role ?? null)
  const displayName =
    profile?.display_name ||
    user?.user_metadata?.display_name ||
    user?.email ||
    ''
  const avatarUrl = profile?.avatar_url || null

  const value = useMemo(
    () => ({
      user,
      profile,
      role,
      displayName,
      avatarUrl,
      loading,
      supabaseConfigured,
      signIn,
      signOut,
      refreshProfile,
    }),
    [user, profile, role, displayName, avatarUrl, loading, signIn, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
