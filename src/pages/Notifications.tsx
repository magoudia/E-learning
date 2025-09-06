import { useEffect, useMemo, useState } from 'react'
import Layout from '@/components/Layout'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface RecipientRow {
  id: string
  read_at: string | null
  notifications: {
    id: string
    title: string
    body: string
    created_at: string
    created_by?: string | null
  } | null
}

export default function Notifications() {
  const { profile, loading } = useAuth()
  const [items, setItems] = useState<RecipientRow[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [marking, setMarking] = useState(false)

  const isStudent = useMemo(() => profile?.role === 'student', [profile?.role])

  const fetchItems = async () => {
    if (!profile?.id) return
    setLoadingList(true)
    try {
      const { data, error } = await supabase
        .from('notification_recipients')
        .select('id, read_at, notifications(id, title, body, created_at, created_by)')
        .eq('profile_id', profile.id)
        .order('created_at', { ascending: false, foreignTable: 'notifications' })
      if (error) throw error
      setItems((data as any) ?? [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    fetchItems()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id])

  const markAllAsRead = async () => {
    if (!profile?.id) return
    setMarking(true)
    try {
      const now = new Date().toISOString()
      const { error } = await supabase
        .from('notification_recipients')
        .update({ read_at: now } as any)
        .eq('profile_id', profile.id)
        .is('read_at', null)
      if (error) throw error
      await fetchItems()
    } catch (e) {
      console.error(e)
    } finally {
      setMarking(false)
    }
  }

  const markOneAsRead = async (id: string) => {
    try {
      const now = new Date().toISOString()
      const { error } = await supabase
        .from('notification_recipients')
        .update({ read_at: now } as any)
        .eq('id', id)
        .is('read_at', null)
      if (error) throw error
      setItems(prev => prev.map(it => it.id === id ? { ...it, read_at: now } : it))
    } catch (e) {
      console.error(e)
    }
  }

  if (loading) return <div className="p-6">Chargement...</div>
  if (!isStudent) return (
    <Layout>
      <div className="p-6">Cette page est réservée aux étudiants. Les administrateurs gèrent via <b>Admin &gt; Notifications</b>.</div>
    </Layout>
  )

  const unreadCount = items.filter(i => !i.read_at).length

  return (
    <Layout>
      <div className="p-6 space-y-6 max-w-3xl mx-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Mes notifications</h2>
          <Button variant="secondary" onClick={markAllAsRead} disabled={marking || unreadCount === 0}>
            {marking ? 'Marquage...' : unreadCount > 0 ? `Tout marquer comme lu (${unreadCount})` : 'Tout est lu'}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Boîte de réception</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingList && <div className="py-4 text-sm text-muted-foreground">Chargement...</div>}
            {!loadingList && items.length === 0 && (
              <div className="py-4 text-sm text-muted-foreground">Aucune notification pour le moment.</div>
            )}
            <ul className="divide-y">
              {items.map((row) => (
                <li key={row.id} className="py-3 flex items-start gap-3">
                  <div className={`mt-1 h-2 w-2 rounded-full ${row.read_at ? 'bg-muted' : 'bg-blue-600'}`}></div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{row.notifications?.title ?? 'Notification'}</div>
                      <div className="text-xs text-muted-foreground">
                        {row.notifications?.created_at ? new Date(row.notifications.created_at).toLocaleString() : ''}
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground whitespace-pre-line mt-1">
                      {row.notifications?.body ?? ''}
                    </div>
                    {!row.read_at && (
                      <div className="mt-2">
                        <Button size="sm" variant="ghost" onClick={() => markOneAsRead(row.id)}>Marquer comme lu</Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
