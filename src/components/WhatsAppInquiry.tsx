import { useRef, useState } from 'react';
import { ArrowUpRight, LockKeyhole } from 'lucide-react';
import { Button } from './ui/button';
import { WHATSAPP_BASE } from '@/lib/countries';
import { submitInquiryLead } from '@/lib/leads.functions';
import { TurnstileWidget, turnstileEnabled, TURNSTILE_REQUIRED_MESSAGE } from './Turnstile';

type Status =
  | { kind: 'idle' }
  // WhatsApp opened; server copy confirmed forwarded.
  | { kind: 'opened-forwarded'; waUrl: string }
  // WhatsApp opened, but the server copy was NOT confirmed — the WhatsApp
  // message the customer sends is the only copy of this lead.
  | { kind: 'opened-unforwarded'; waUrl: string }
  // Popup blocked: nothing was sent anywhere yet.
  | { kind: 'blocked'; waUrl: string };

export function WhatsAppInquiry({ destination = '', b2b = false }: { destination?: string; b2b?: boolean }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  return <form className="inquiry-form" aria-busy={submitting} onSubmit={e => {
    e.preventDefault();
    if (submittingRef.current) return; // double-submit guard
    if (turnstileEnabled && !turnstileToken) { setCaptchaError(TURNSTILE_REQUIRED_MESSAGE); return; }
    setCaptchaError(null);
    submittingRef.current = true;
    setSubmitting(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('Full name') || '');
    const phone = String(data.get('WhatsApp number') || '');
    const city = String(data.get('City') || '');
    const service = String(data.get('Service') || '');
    const text = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS,\n${b2b ? 'B2B Sub-Agent Signup' : 'Free Visa Consultation'}\n` + Array.from(data.entries()).filter(([k, v]) => k !== 'company_website' && k !== 'cf-turnstile-response' && !(k === 'Email' && !String(v).trim())).map(([k,v]) => `${k}: ${v}`).join('\n');
    const waUrl = `${WHATSAPP_BASE}?text=${encodeURIComponent(text)}`;
    // Open WhatsApp inside the click gesture so popup blockers allow it.
    const opened = window.open(waUrl, '_blank', 'noopener,noreferrer');
    // Forward a server copy (audit M3: the Make webhook URL is a server
    // env var, never shipped to the browser) and report the result
    // honestly (re-audit F4) instead of implying receipt either way.
    void submitInquiryLead({ data: {
      name, phone, city, service,
      email: String(data.get('Email') || '').trim(),
      destination: String(data.get('Destination') || ''),
      agency: String(data.get('Agency') || ''),
      b2b,
      company_website: String(data.get('company_website') || ''),
      turnstile_token: turnstileToken,
    } }).then(res => {
      if (!opened) setStatus({ kind: 'blocked', waUrl });
      else if (res.forwarded) setStatus({ kind: 'opened-forwarded', waUrl });
      else setStatus({ kind: 'opened-unforwarded', waUrl });
    }).catch(err => {
      console.error('[lead] inquiry forward failed', err);
      setStatus(opened ? { kind: 'opened-unforwarded', waUrl } : { kind: 'blocked', waUrl });
    }).finally(() => {
      submittingRef.current = false;
      setSubmitting(false);
      setTurnstileReset(n => n + 1); // token is single-use
    });
  }}>
    <span className="eyebrow">LET’S PLAN YOUR NEXT CHAPTER</span><h2>{b2b ? 'Become a travel partner' : 'Where do you want to go?'}</h2><p>{b2b ? 'Connect with our wholesale travel desk.' : 'Tell us a little. We’ll take it from here.'}</p>
    {/* Honeypot: humans never see/fill this; bots that do are dropped server-side. */}
    <input name="company_website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
    <label>Full name<input name="Full name" placeholder="Your full name" required minLength={2} autoComplete="name" /></label>
    {b2b && <label>Agency / company<input name="Agency" placeholder="Your agency name" required /></label>}
    <div className="form-pair">
      <label>WhatsApp number<input name="WhatsApp number" type="tel" placeholder="+92 3XX XXXXXXX" autoComplete="tel" pattern="[+0-9 \-]{7,20}" required /></label>
      <label>City<input name="City" placeholder="Your city" required minLength={2} autoComplete="address-level2" /></label>
    </div>
    <label>Email (optional)<input name="Email" type="email" placeholder="you@example.com" autoComplete="email" maxLength={160} /></label>
    <div className="form-pair"><label>Destination<select name="Destination" defaultValue={destination} required><option value="" disabled>Select destination</option>{['Saudi Arabia','UAE','Turkey','UK','USA','Europe/Schengen','Malaysia','Thailand','Other'].map(d => <option key={d}>{d}</option>)}</select></label><label>Service<select name="Service" required defaultValue=""><option value="" disabled>Select service</option>{['Visit Visa','Umrah Package','Work/Study File Prep','Air Ticket',...(b2b ? ['B2B Partnership'] : [])].map(d => <option key={d}>{d}</option>)}</select></label></div>
    <TurnstileWidget action="whatsapp-inquiry" onToken={setTurnstileToken} resetSignal={turnstileReset} />
    {captchaError && <small role="alert">{captchaError}</small>}
    <Button type="submit" className="consultation-submit" disabled={submitting}>{submitting ? 'Opening WhatsApp…' : b2b ? 'Request B2B Partnership' : 'Get Free Visa Consultation'}<ArrowUpRight /></Button>
    {status.kind === 'idle' && <small><LockKeyhole size={12}/>Your details stay private. No obligation, just guidance.</small>}
    {status.kind === 'opened-forwarded' && <small role="status">WhatsApp is open — please press Send there so our team gets your message. A copy of your inquiry was also saved with our office.</small>}
    {status.kind === 'opened-unforwarded' && <small role="alert">WhatsApp is open — please press Send there. Your inquiry reaches us only when you send that WhatsApp message, so do not close it without sending.</small>}
    {status.kind === 'blocked' && <small role="alert">WhatsApp could not open automatically, and nothing has been sent yet. <a href={status.waUrl} target="_blank" rel="noopener noreferrer">Tap here to open WhatsApp</a> and press send there.</small>}
  </form>;
}
