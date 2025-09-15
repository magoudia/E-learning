export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  try {
    const { courseId, amount } = (req.body || {}) as {
      courseId?: string
      amount?: number
    }

    if (!courseId || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid request: missing courseId or amount' })
    }

    // Ici, intégrer l’API Orange Money réelle (création de facture / redirection).
    // En attendant, on renvoie une URL de succès pour la démo.
    const origin = req.headers['x-forwarded-proto'] && req.headers['x-forwarded-host']
      ? `${req.headers['x-forwarded-proto']}://${req.headers['x-forwarded-host']}`
      : (process.env.PUBLIC_SITE_URL || 'http://localhost:5173')

    const qs = new URLSearchParams({ courseId, price: String(amount) })

    return res.status(200).json({ url: `${origin}/checkout/success?${qs.toString()}` })
  } catch (err: any) {
    console.error('OM session error', err)
    return res.status(500).json({ error: err?.message || 'Internal Server Error' })
  }
}
