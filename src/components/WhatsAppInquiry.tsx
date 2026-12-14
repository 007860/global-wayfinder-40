import { useRef, useState } from 'react';
import { ArrowUpRight, LockKeyhole } from 'lucide-react';
import { Button } from './ui/button';
import { WHATSAPP_BASE } from '@/lib/countries';
import { submitInquiryLead } from '@/lib/leads.functions';

export function WhatsAppInquiry({ destination = '', b2b = false }: { destination?: string; b2b?: boolean }) {
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  return <form className="inquiry-form" aria-busy={submitting} onSubmit={e => {
    e.preventDefault();
    if (submittingRef.current) return; // double-submit guard
    submittingRef.current = true;
    setSubmitting(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('Full name') || '');
    const phone = String(data.get('WhatsApp number') || '');
    const city = String(data.get('City') || '');
    const service = String(data.get('Service') || '');
    // Forward the lead server-side (audit M3: the Make webhook URL is a
    // server env var now, never shipped to the browser). Fire-and-forget
    // so the WhatsApp window below still opens inside the click gesture.
    void submitInquiryLead({ data: {
      name, phone, city, service,
      destination: String(data.get('Destination') || ''),
      agency: String(data.get('Agency') || ''),
      b2b,
      company_website: String(data.get('company_website') || ''),
    } }).catch(err => console.error('[lead] inquiry forward failed', err));
    const text = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS,\n${b2b ? 'B2B Sub-Agent Signup' : 'Free Visa Consultation'}\n` + Array.from(data.entries()).filter(([k]) => k !== 'company_website').map(([k,v]) => `${k}: ${v}`).join('\n');
    window.open(`${WHATSAPP_BASE}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setReady(true);
    // Re-enable shortly after so the user can retry if WhatsApp was blocked.
    window.setTimeout(() => { submittingRef.current = false; setSubmitting(false); }, 2000);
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
    <div className="form-pair"><label>Destination<select name="Destination" defaultValue={destination} required><option value="" disabled>Select destination</option>{['Saudi Arabia','UAE','Turkey','UK','USA','Europe/Schengen','Malaysia','Thailand','Other'].map(d => <option key={d}>{d}</option>)}</select></label><label>Service<select name="Service" required defaultValue=""><option value="" disabled>Select service</option>{['Visit Visa','Umrah Package','Work/Study File Prep','Air Ticket',...(b2b ? ['B2B Partnership'] : [])].map(d => <option key={d}>{d}</option>)}</select></label></div>
    <Button type="submit" className="consultation-submit" disabled={submitting}>{submitting ? 'Opening WhatsApp…' : b2b ? 'Request B2B Partnership' : 'Get Free Visa Consultation'}<ArrowUpRight /></Button>
    <small><LockKeyhole size={12}/>{ready ? 'Continue in WhatsApp and send your inquiry to our team.' : 'Your details stay private. No obligation, just guidance.'}</small>
  </form>;
}
