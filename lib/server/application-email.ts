import { validEmail } from '../hackathon-application'

type Contact = { email: string; personalEmail?: string | null }

export function applicationRecipient(contact: Contact) {
  return contact.personalEmail?.trim() || contact.email.trim()
}

// The application is already committed. Delivery errors must never invalidate its receipt.
export async function sendSubmissionConfirmation(id: string, contact: Contact) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.APPLICATION_EMAIL_FROM
  if (!key || !from) {
    console.warn('Application confirmation skipped: email is not configured.')
    return
  }

  try {
    const to = applicationRecipient(contact)
    if (!validEmail(to)) throw new Error('Invalid recipient')
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'application-submitted/' + id,
      },
      body: JSON.stringify({
        from, to: [to],
        subject: 'Hook ’Em Hacks 2027 application received',
        text: 'Thanks for applying to Hook ’Em Hacks 2027! We received your application. No further action is needed right now.',
      }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) console.error('Application confirmation rejected', id, response.status)
  } catch {
    console.error('Application confirmation failed', id)
  }
}
