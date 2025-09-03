import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Layout from '@/components/Layout'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'

interface Category { id: string; name: string }
interface CourseItem {
  id: string
  title: string
  thumbnail_url: string | null
  price: number | null
  level: string | null
  category_id: string | null
}

export default function CoursesList() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [category, setCategory] = useState<string | ''>(searchParams.get('category') || '')
  const [categories, setCategories] = useState<Category[]>([])
  const [courses, setCourses] = useState<CourseItem[]>([])

  const filteredCourses = useMemo(() => {
    let list = courses
    if (category) list = list.filter(c => c.category_id === category)
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      list = list.filter(c => c.title.toLowerCase().includes(q))
    }
    return list
  }, [courses, category, query])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const [{ data: cats }, { data: crs }] = await Promise.all([
        supabase.from('categories').select('id, name').order('name', { ascending: true }),
        supabase.from('courses').select('id, title, thumbnail_url, price, level, category_id, is_published').eq('is_published', true).order('created_at', { ascending: false }),
      ])
      setCategories(cats || [])
      setCourses((crs || []).map(c => ({
        id: c.id,
        title: c.title,
        thumbnail_url: c.thumbnail_url,
        price: (c as any).price ?? null,
        level: (c as any).level ?? null,
        category_id: (c as any).category_id ?? null,
      })))
      setLoading(false)
    }
    load()
  }, [])

  useEffect(() => {
    const params: any = {}
    if (query) params.q = query
    if (category) params.category = category
    setSearchParams(params)
  }, [query, category, setSearchParams])

  return (
    <Layout>
      <div className="p-8 space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[240px]">
            <label className="text-sm font-medium mb-1 block">{t('courses.list.searchLabel')}</label>
            <Input placeholder={t('courses.list.searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="w-[260px]">
            <label className="text-sm font-medium mb-1 block">{t('courses.list.categoryLabel')}</label>
            <Select value={category || 'all'} onValueChange={(v) => setCategory(v === 'all' ? '' : v)}>
              <SelectTrigger>
                <SelectValue placeholder={t('courses.list.categoryPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('courses.list.categoryAll')}</SelectItem>
                {categories.map(cat => (
                  <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <p>{t('common.loading')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map(c => (
              <Card key={c.id} className="overflow-hidden">
                {c.thumbnail_url ? (
                  <img src={c.thumbnail_url} alt={c.title} className="w-full h-40 object-cover" />
                ) : (
                  <div className="w-full h-40 bg-muted" />
                )}
                <CardHeader>
                  <CardTitle className="line-clamp-2">{c.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <div className="space-x-2">
                    {c.level && <Badge variant="secondary">{t(`levels.${c.level}`, { defaultValue: t('levels.undefined') })}</Badge>}
                    {typeof c.price === 'number' && <Badge>{c.price} {t('currency.fcfa')}</Badge>}
                  </div>
                  <Button asChild>
                    <Link to={`/courses/${c.id}`}>{t('courses.list.view')}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
            {filteredCourses.length === 0 && (
              <p>{t('courses.list.empty')}</p>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}
