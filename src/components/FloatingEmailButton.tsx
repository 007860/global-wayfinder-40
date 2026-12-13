import { WHATSAPP_URL } from '@/lib/countries';
import { WhatsAppIcon } from '@/components/SocialIcons';

export function FloatingEmailButton() {
  return (
    <a
      className="global-whatsapp"
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Al-Bahr Travels on WhatsApp"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
