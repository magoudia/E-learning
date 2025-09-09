import { createContext, useContext, useEffect, useState } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/integrations/supabase/client'
import { useToast } from './use-toast'
import i18n from '@/i18n'

interface Profile {
  id: string
  user_id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: 'admin' | 'instructor' | 'student'
  avatar_url: string | null
  bio: string | null
}

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: any }>
  signUp: (email: string, password: string, firstName: string, lastName: string, phone?: string | null) => Promise<{ error: any }>
  signOut: () => Promise<void>
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: any }>
  resetPassword: (email: string) => Promise<{ error: any }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  // Device limiting (Option A)
  const getOrCreateDeviceId = (): string | null => {
    try {
      if (typeof window === 'undefined') return null
      const key = 'device_id'
      let id = window.localStorage.getItem(key)
      if (!id) {
        // simple UUIDv4 generator
        id = ([1e7] as any + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c: any) =>
          (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
        )
        window.localStorage.setItem(key, id)
      }
      return id
    } catch {
      return null
    }
  }

  const registerDeviceAndEnforceLimit = async (userId: string) => {
    try {
      const deviceId = getOrCreateDeviceId()
      if (!deviceId) return
      // Get profile id
      const { data: prof, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', userId)
        .single()
      if (pErr || !prof?.id) return

      // Upsert current device
      const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : null
      await (supabase as any)
        .from('user_devices')
        .upsert({
          profile_id: prof.id,
          device_id: deviceId,
          user_agent: userAgent,
          last_seen: new Date().toISOString(),
        }, { onConflict: 'profile_id,device_id' })

      // Max devices: utiliser une valeur par défaut locale (2). Si vous ajoutez la colonne plus tard,
      // vous pourrez la lire ici. Pour l'instant, éviter les erreurs 400 dues à une colonne inexistante.
      const maxDevices = 2

      // Count devices
      const { data: devices } = await (supabase as any)
        .from('user_devices')
        .select('device_id, last_seen')
        .eq('profile_id', prof.id)
      const deviceCount = (devices?.length ?? 0)

      // Enforce: if current device is new and we exceed limit, sign out
      // We already upserted current device, so enforcement just checks count
      if (deviceCount > maxDevices) {
        toast({
          title: 'Trop d\'appareils connectés',
          description: `Limite autorisée: ${maxDevices}. Déconnexion effectuée. Veuillez vous reconnecter sur l\'appareil souhaité.`,
          variant: 'destructive'
        })
        await supabase.auth.signOut()
      }
    } catch (_) {
      // en cas d'erreur, ne pas bloquer la navigation
    }
  }

  // Met à jour last_seen pour l'appareil courant (heartbeat)
  async function heartbeatUpdateLastSeen(userId: string) {
    try {
      const deviceId = getOrCreateDeviceId()
      if (!deviceId) return
      // Récupérer profile.id depuis user_id
      const { data: prof, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', userId)
        .single()
      if (pErr || !prof?.id) return

      const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : null
      await (supabase as any)
        .from('user_devices')
        .upsert({
          profile_id: prof.id,
          device_id: deviceId,
          user_agent: userAgent,
          last_seen: new Date().toISOString(),
        }, { onConflict: 'profile_id,device_id' })
    } catch (_) {
      // silencieux
    }
  }

  const applyUserLocale = async (userId: string) => {
    try {
      // Fetch profile.id from user_id
      const { data: prof, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', userId)
        .single()
      if (pErr || !prof) return
      // Fetch user_settings for that profile
      const { data: us, error: sErr } = await (supabase as any)
        .from('user_settings')
        .select('locale')
        .eq('profile_id', prof.id)
        .maybeSingle()
      if (sErr) return
      const locale = (us?.locale as 'fr' | 'en' | undefined) ?? 'fr'
      if (i18n.language !== locale) {
        await i18n.changeLanguage(locale)
        if (typeof window !== 'undefined') {
          try { window.localStorage?.setItem('locale', locale) } catch {}
          if (typeof document !== 'undefined') {
            document.documentElement.lang = locale
          }
        }
      }
    } catch (_) {
      // ignore i18n errors
    }
  }

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single()

      if (error) throw error
      setProfile(data)
    } catch (error) {
      console.error('Error fetching profile:', error)
    }
  }

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session)
        setUser(session?.user ?? null)
        
        if (session?.user) {
          setTimeout(() => {
            fetchProfile(session.user.id)
          }, 0)
          // apply locale
          setTimeout(() => {
            applyUserLocale(session.user!.id)
          }, 0)
          // register device and enforce limit
          registerDeviceAndEnforceLimit(session.user.id)
          // heartbeat initial
          heartbeatUpdateLastSeen(session.user.id)
        } else {
          setProfile(null)
        }
        
        setLoading(false)
      }
    )

    // Get initial session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      
      if (session?.user) {
        await Promise.allSettled([
          fetchProfile(session.user.id),
          applyUserLocale(session.user.id),
          registerDeviceAndEnforceLimit(session.user.id),
          heartbeatUpdateLastSeen(session.user.id)
        ])
      }
      
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Intervalle et écouteurs de visibilité pour maintenir last_seen à jour
  useEffect(() => {
    if (!user?.id) return

    const tick = () => heartbeatUpdateLastSeen(user.id!)
    // appel immédiat (sécurité supplémentaire)
    tick()

    const interval = setInterval(tick, 2 * 60 * 1000) // toutes les 2 minutes

    const onVisibilityChange = () => {
      try {
        if (document.visibilityState === 'visible') tick()
      } catch {}
    }
    const onBeforeUnload = () => {
      try { tick() } catch {}
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', onBeforeUnload)
    }

    return () => {
      clearInterval(interval)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', onBeforeUnload)
      }
    }
  }, [user?.id])

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      
      if (error) {
        toast({
          title: "Erreur de connexion",
          description: error.message,
          variant: "destructive"
        })
      } else {
        toast({
          title: "Connexion réussie",
          description: "Vous êtes maintenant connecté"
        })
      }
      
      return { error }
    } catch (error) {
      return { error }
    }
  }

  const signUp = async (email: string, password: string, firstName: string, lastName: string, phone?: string | null) => {
    try {
      const redirectUrl = `${window.location.origin}/`
      
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            first_name: firstName,
            last_name: lastName,
            phone: phone ?? null,
          }
        }
      })
      
      if (error) {
        toast({
          title: "Erreur d'inscription",
          description: error.message,
          variant: "destructive"
        })
      } else {
        toast({
          title: "Inscription réussie",
          description: "Vérifiez votre email pour confirmer votre compte"
        })
      }
      
      return { error }
    } catch (error) {
      return { error }
    }
  }

  const signOut = async () => {
    try {
      await supabase.auth.signOut()
      toast({
        title: "Déconnexion",
        description: "Vous avez été déconnecté"
      })
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const updateProfile = async (updates: Partial<Profile>) => {
    try {
      if (!user) throw new Error('No user logged in')
      
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('user_id', user.id)

      if (error) throw error
      
      // Refresh profile
      await fetchProfile(user.id)
      
      toast({
        title: "Profil mis à jour",
        description: "Vos informations ont été mises à jour"
      })
      
      return { error: null }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le profil",
        variant: "destructive"
      })
      return { error }
    }
  }

  // Configuration de l'intervalle pour la mise à jour de la présence
  useEffect(() => {
    if (!user?.id) return

    const tick = async () => {
      try {
        await heartbeatUpdateLastSeen(user.id)
      } catch (error) {
        console.error('Error in heartbeat:', error)
      }
    }

    // Exécuter immédiatement
    tick()

    // Configurer l'intervalle
    const interval = setInterval(tick, 2 * 60 * 1000) // toutes les 2 minutes

const onVisibilityChange = () => {
  try {
    if (document.visibilityState === 'visible') tick()
  } catch {}
}
const onBeforeUnload = () => {
  try { tick() } catch {}
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', onVisibilityChange)
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', onBeforeUnload)
}

    return () => {
      clearInterval(interval)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', onBeforeUnload)
      }
    }
  }, [user?.id])

  const signIn = async (email: string, password: string) => {
try {
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  
  if (error) {
    toast({
      title: "Erreur de connexion",
      description: error.message,
      variant: "destructive"
    })
  } else {
    toast({
      title: "Connexion réussie",
      description: "Vous êtes maintenant connecté"
    })
  }
  
  return { error }
} catch (error) {
  return { error }
}
}

const signUp = async (email: string, password: string, firstName: string, lastName: string, phone?: string | null) => {
try {
  const redirectUrl = `${window.location.origin}/`
  
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectUrl,
      data: {
        first_name: firstName,
        last_name: lastName,
        phone: phone ?? null,
      }
    }
  })
  
  if (error) {
    toast({
      title: "Erreur d'inscription",
      description: error.message,
      variant: "destructive"
    })
  } else {
    toast({
      title: "Inscription réussie",
      description: "Vérifiez votre email pour confirmer votre compte"
    })
  }
  
  return { error }
} catch (error) {
  return { error }
}
}

const signOut = async () => {
try {
  await supabase.auth.signOut()
  toast({
    title: "Déconnexion",
    description: "Vous avez été déconnecté"
  })
} catch (error) {
  console.error('Error signing out:', error)
}
}

const updateProfile = async (updates: Partial<Profile>) => {
try {
  if (!user) throw new Error('No user logged in')
  
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('user_id', user.id)

  if (error) throw error
  
  // Refresh profile
  await fetchProfile(user.id)
  
  toast({
    title: "Profil mis à jour",
    description: "Vos informations ont été mises à jour"
  })
  
  return { error: null }
} catch (error) {
  toast({
    title: "Erreur",
    description: "Impossible de mettre à jour le profil",
    variant: "destructive"
  })
  return { error }
}
}

const resetPassword = async (email: string) => {
try {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/update-password`,
  })
  return { error }
} catch (error) {
  console.error('Error resetting password:', error)
  return { error }
}
}

const value = {
  user,
  session,
  profile,
  loading,
  signIn,
  signUp,
  signOut,
  updateProfile,
  resetPassword,
}

return (
  <AuthContext.Provider value={{
    user,
    session,
    profile,
    loading,
    signIn,
    signUp,
    signOut,
    updateProfile,
    resetPassword,
  }}>
    {children}
  </AuthContext.Provider>
)