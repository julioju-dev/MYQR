import { QRContentData, QRLogoLayer, QRProjectConfig } from '../types/qr';

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildQRPayload(content: QRContentData): string {
  switch (content.type) {
    case 'url': {
      const trimmed = content.url.trim();
      return trimmed || 'https://exemple.fr';
    }
    case 'text': {
      return content.text.trim() || 'Bonjour depuis MyQr';
    }
    case 'wifi': {
      const ssid = escapeWifiField(content.wifi.ssid.trim() || 'MonReseauWiFi');
      const pass = escapeWifiField(content.wifi.password);
      const enc = content.wifi.encryption;
      const hidden = content.wifi.hidden ? 'H:true;' : '';
      if (enc === 'nopass') {
        return `WIFI:T:nopass;S:${ssid};${hidden};`;
      }
      return `WIFI:T:${enc};S:${ssid};P:${pass};${hidden};`;
    }
    case 'vcard': {
      const { firstName, lastName, organization, title, phone, email, website } =
        content.vcard;
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${lastName};${firstName};;;`,
        `FN:${[firstName, lastName].filter(Boolean).join(' ') || 'Contact'}`,
      ];
      if (organization) lines.push(`ORG:${organization}`);
      if (title) lines.push(`TITLE:${title}`);
      if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
      if (email) lines.push(`EMAIL:${email}`);
      if (website) lines.push(`URL:${website}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'email': {
      const to = content.email.to.trim() || 'contact@exemple.fr';
      const params = new URLSearchParams();
      if (content.email.subject.trim()) params.set('subject', content.email.subject.trim());
      if (content.email.body.trim()) params.set('body', content.email.body.trim());
      const query = params.toString();
      return query ? `mailto:${to}?${query}` : `mailto:${to}`;
    }
    case 'phone': {
      const num = content.phone.trim().replace(/\s+/g, '') || '+33612345678';
      return `tel:${num}`;
    }
    case 'whatsapp': {
      const num = content.whatsapp.number.replace(/[^\d]/g, '') || '33612345678';
      const msg = content.whatsapp.message.trim();
      return msg
        ? `https://wa.me/${num}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/${num}`;
    }
  }
}

export function getPayloadSummary(content: QRContentData): string {
  switch (content.type) {
    case 'url':
      return content.url.trim() || 'URL web';
    case 'text':
      return content.text.trim().slice(0, 42) || 'Texte libre';
    case 'wifi':
      return `Wi-Fi · ${content.wifi.ssid || 'Réseau'}`;
    case 'vcard':
      return (
        [content.vcard.firstName, content.vcard.lastName].filter(Boolean).join(' ') ||
        'Carte de visite'
      );
    case 'email':
      return content.email.to || 'E-mail';
    case 'phone':
      return content.phone || 'Téléphone';
    case 'whatsapp':
      return `WhatsApp · ${content.whatsapp.number || 'Contact'}`;
  }
}

export function createEmptyLogoLayer(
  id: string,
  overrides?: Partial<QRLogoLayer>
): QRLogoLayer {
  return {
    id,
    enabled: false,
    dataUrl: null,
    originalDataUrl: null,
    bgRemoved: false,
    name: '',
    aspectRatio: 1,
    x: 50,
    y: 50,
    size: 22,
    rotation: 0,
    opacity: 100,
    frameShape: 'rounded',
    frameColor: '#FFFFFF',
    framePadding: 8,
    excavate: true,
    ...overrides,
  };
}

export const DEFAULT_QR_CONFIG: QRProjectConfig = {
  id: 'default-project',
  name: 'Mon QR Code',
  content: {
    type: 'url',
    url: 'https://myqr.julioju.com',
    text: 'Bienvenue dans notre studio créatif.',
    wifi: {
      ssid: 'Atelier_Invite',
      password: 'MotDePasse2026',
      encryption: 'WPA',
      hidden: false,
    },
    vcard: {
      firstName: 'Camille',
      lastName: 'Laurent',
      organization: 'Studio Laurent',
      title: 'Directrice Artistique',
      phone: '+33 6 12 34 56 78',
      email: 'camille@studiolaurent.fr',
      website: 'https://studiolaurent.fr',
    },
    email: {
      to: 'bonjour@exemple.fr',
      subject: 'Demande de contact',
      body: 'Bonjour,',
    },
    phone: '+33 6 12 34 56 78',
    whatsapp: {
      number: '+33 6 12 34 56 78',
      message: 'Bonjour, je vous contacte via votre QR code.',
    },
  },
  style: {
    errorCorrection: 'H',
    moduleShape: 'rounded',
    eyeFrameShape: 'rounded',
    eyePupilShape: 'rounded',
    gradientType: 'solid',
    fgColor: '#0F172A',
    fgColorSecondary: '#1D4ED8',
    customEyeColor: false,
    eyeColor: '#1D4ED8',
    bgColor: '#FFFFFF',
    transparentBg: false,
    quietZone: 3,
  },
  logos: [createEmptyLogoLayer('layer-1')],
  bgImage: {
    enabled: false,
    dataUrl: null,
    name: '',
    opacity: 65,
    washOpacity: 55,
  },
  outerFrame: {
    style: 'none',
    label: 'SCANNEZ-MOI',
    bgColor: '#0F172A',
    textColor: '#FFFFFF',
  },
};
