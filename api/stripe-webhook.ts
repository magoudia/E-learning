import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

// Security: these must be set in Vercel environment variables
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!STRIPE_WEBHOOK_SECRET) {
  console.error('Missing STRIPE_WEBHOOK_SECRET environment variable')
}
if (!SUPABASE_URL) {
  console.error('Missing SUPABASE_URL environment variable')
}
if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable')
}

// We don't initialize Stripe client here; we only need to construct events

// Disable default body parsing to get raw body for signature verification
export const config = {
  api: {
    bodyParser: false,
  },
} as any

// Helper to read raw body from the request
async function getRawBody(req: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  try {
    if (!STRIPE_WEBHOOK_SECRET) {
      return res.status(500).json({ error: 'Webhook not configured' })
    }

    const rawBody = await getRawBody(req)
    const signature = req.headers['stripe-signature']

    let event: Stripe.Event
    try {
      // Using minimal type import to avoid needing Stripe key here
      const stripe = new Stripe('sk_test_00000000000000', { apiVersion: '2024-06-20' })
      event = stripe.webhooks.constructEvent(rawBody, signature as string, STRIPE_WEBHOOK_SECRET)
    } catch (err: any) {
      console.error('Stripe signature verification failed', err)
      return res.status(400).json({ error: `Webhook Error: ${err?.message || 'invalid signature'}` })
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session
      const courseId = (session.metadata && session.metadata['courseId']) || undefined
      const userId = (session.metadata && session.metadata['userId']) || undefined

      if (!courseId || !userId) {
        console.warn('Missing metadata on session; skipping enrollment', { courseId, userId })
      } else {
        if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
          console.error('Supabase service not configured; cannot create enrollment')
        } else {
          const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
          const { error } = await supabase.from('enrollments').insert({
            course_id: courseId,
            user_id: userId,
          })
          if (error) {
            console.error('Failed to insert enrollment from webhook', error)
          } else {
            console.log('Enrollment created from webhook', { courseId, userId })
          }
        }
      }
    }

    // Always respond 200 to acknowledge receipt unless critical error
    return res.status(200).json({ received: true })
  } catch (err: any) {
    console.error('Webhook handler error', err)
    return res.status(500).json({ error: 'Internal Server Error' })
  }
}
