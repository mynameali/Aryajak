import { useEffect, useState } from 'react';
import { Globe, MessageCircle, Play, Send } from 'lucide-react';
import type { SocialLink } from '../types/site';

interface SocialIconProps {
  social: SocialLink;
  className?: string;
}

export function SocialIcon({ social, className = 'w-6 h-6' }: SocialIconProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [social.logoUrl]);

  if (social.logoUrl && !logoFailed) {
    return (
      <img
        src={social.logoUrl}
        alt={`لوگوی ${social.name}`}
        referrerPolicy="no-referrer"
        onError={() => setLogoFailed(true)}
        className={`${className} object-contain rounded-sm`}
      />
    );
  }

  switch (social.iconKey) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'telegram':
      return <Send className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'whatsapp':
      return <MessageCircle className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M6.5 8.5v9H4v-9h2.5ZM5.25 4.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM20 17.5h-2.5v-4.6c0-1.15-.4-1.9-1.4-1.9-.76 0-1.2.52-1.4 1.02-.08.18-.1.44-.1.7v4.78H12.1s.03-7.75 0-8.55h2.5v1.2c.33-.5.93-1.25 2.26-1.25 1.65 0 2.89 1.08 2.89 3.4l.25 5.2Z" />
        </svg>
      );
    case 'aparat':
      return <Play className={className} strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Globe className={className} strokeWidth={1.75} aria-hidden="true" />;
  }
}
