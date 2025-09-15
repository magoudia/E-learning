import Stripe from 'stripe'

const stripeSecret = process.env.STRIPE_SECRET_KEY

if (!stripeSecret) {
  // This error will appear in logs on first invocation if not configured
  console.error('Missing STRIPE_SECRET_KEY environment variable')
}

const stripe = new Stripe(stripeSecret || '', {
  apiVersion: '2024-06-20',
  typescript: true,
})

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  try {
    const { courseId, amount, currency = 'xof', userId } = (req.body || {}) as {
      courseId?: string
      amount?: number
      currency?: string
      userId?: string
    }

    if (!stripeSecret) {
      return res.status(500).json({ error: 'Stripe not configured' })
    }

    if (!courseId || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid request: missing courseId or amount' })
    }

    // Build success/cancel URLs with query params so the frontend can finalize flows
    const origin = req.headers['x-forwarded-proto'] && req.headers['x-forwarded-host']
      ? `${req.headers['x-forwarded-proto']}://${req.headers['x-forwarded-host']}`
      : (process.env.PUBLIC_SITE_URL || 'http://localhost:5173')

    const qs = new URLSearchParams({ courseId, price: String(amount) })

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      success_url: `${origin}/checkout/success?${qs.toString()}`,
      cancel_url: `${origin}/checkout/cancel?${qs.toString()}`,
      line_items: [
        {
          price_data: {
            currency: currency,
            product_data: {
              name: 'Course purchase',
              metadata: {
                courseId,
              },
            },
            unit_amount: Math.round(amount * 100), // smallest currency unit
          },
          quantity: 1,
        },
      ],
      metadata: {
        courseId,
        userId: userId || '',
      },
    })

    return res.status(200).json({ url: session.url })
  } catch (err: any) {
    console.error('Stripe session error', err)
    return res.status(500).json({ error: err?.message || 'Internal Server Error' })
  }
}
