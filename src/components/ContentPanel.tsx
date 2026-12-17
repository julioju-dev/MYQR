import {
  Globe,
  Type,
  Wifi,
  Contact,
  Mail,
  Phone,
  MessageCircle,
} from 'lucide-react';
import { QRContentData, QRContentType } from '../types/qr';

interface ContentPanelProps {
  content: QRContentData;
  onChange: (next: QRContentData) => void;
}

const CONTENT_TYPES: {
  id: QRContentType;
  label: string;
  icon: typeof Globe;
}[] = [
  { id: 'url', label: 'Lien URL', icon: Globe },
  { id: 'text', label: 'Texte', icon: Type },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'vcard', label: 'Contact', icon: Contact },
  { id: 'email', label: 'E-mail', icon: Mail },
  { id: 'phone', label: 'Téléphone', icon: Phone },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
];

export function ContentPanel({ content, onChange }: ContentPanelProps) {
  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors';
  const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

  return (
    <div className="space-y-5">
      <div>
        <span className={labelCls}>Type de contenu</span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {CONTENT_TYPES.map((item) => {
            const Icon = item.icon;
            const active = content.type === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange({ ...content, type: item.id })}
                className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200/80 space-y-4">
        {content.type === 'url' && (
          <div>
            <label htmlFor="qr-url" className={labelCls}>
              Adresse web (URL)
            </label>
            <input
              id="qr-url"
              type="url"
              value={content.url}
              onChange={(e) => onChange({ ...content, url: e.target.value })}
              placeholder="https://votre-site.fr"
              className={`${inputCls} font-mono text-[13px]`}
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Incluez https:// pour une ouverture directe sur mobile.
            </p>
          </div>
        )}

        {content.type === 'text' && (
          <div>
            <label htmlFor="qr-text" className={labelCls}>
              Texte brut
            </label>
            <textarea
              id="qr-text"
              rows={4}
              value={content.text}
              onChange={(e) => onChange({ ...content, text: e.target.value })}
              placeholder="Saisissez votre message, code promo ou instruction..."
              className={inputCls}
            />
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {content.text.length} caractères
            </p>
          </div>
        )}

        {content.type === 'wifi' && (
          <div className="space-y-3.5">
            <div>
              <label htmlFor="wifi-ssid" className={labelCls}>
                Nom du réseau (SSID)
              </label>
              <input
                id="wifi-ssid"
                type="text"
                value={content.wifi.ssid}
                onChange={(e) =>
                  onChange({
                    ...content,
                    wifi: { ...content.wifi, ssid: e.target.value },
                  })
                }
                placeholder="MonReseauWiFi"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="wifi-enc" className={labelCls}>
                Sécurité
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(['WPA', 'WEP', 'nopass'] as const).map((enc) => (
                  <button
                    key={enc}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...content,
                        wifi: { ...content.wifi, encryption: enc },
                      })
                    }
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      content.wifi.encryption === enc
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {enc === 'nopass' ? 'Ouvert' : enc === 'WPA' ? 'WPA / WPA2' : 'WEP'}
                  </button>
                ))}
              </div>
            </div>

            {content.wifi.encryption !== 'nopass' && (
              <div>
                <label htmlFor="wifi-pass" className={labelCls}>
                  Mot de passe
                </label>
                <input
                  id="wifi-pass"
                  type="text"
                  value={content.wifi.password}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      wifi: { ...content.wifi, password: e.target.value },
                    })
                  }
                  placeholder="Mot de passe du Wi-Fi"
                  className={`${inputCls} font-mono text-[13px]`}
                />
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={content.wifi.hidden}
                onChange={(e) =>
                  onChange({
                    ...content,
                    wifi: { ...content.wifi, hidden: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Réseau masqué (SSID non diffusé)</span>
            </label>
          </div>
        )}

        {content.type === 'vcard' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="vc-fn" className={labelCls}>
                  Prénom
                </label>
                <input
                  id="vc-fn"
                  type="text"
                  value={content.vcard.firstName}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      vcard: { ...content.vcard, firstName: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="vc-ln" className={labelCls}>
                  Nom
                </label>
                <input
                  id="vc-ln"
                  type="text"
                  value={content.vcard.lastName}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      vcard: { ...content.vcard, lastName: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="vc-org" className={labelCls}>
                  Entreprise
                </label>
                <input
                  id="vc-org"
                  type="text"
                  value={content.vcard.organization}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      vcard: { ...content.vcard, organization: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="vc-title" className={labelCls}>
                  Fonction
                </label>
                <input
                  id="vc-title"
                  type="text"
                  value={content.vcard.title}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      vcard: { ...content.vcard, title: e.target.value },
                    })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="vc-phone" className={labelCls}>
                Téléphone
              </label>
              <input
                id="vc-phone"
                type="tel"
                value={content.vcard.phone}
                onChange={(e) =>
                  onChange({
                    ...content,
                    vcard: { ...content.vcard, phone: e.target.value },
                  })
                }
                className={`${inputCls} font-mono text-[13px]`}
              />
            </div>

            <div>
              <label htmlFor="vc-email" className={labelCls}>
                E-mail
              </label>
              <input
                id="vc-email"
                type="email"
                value={content.vcard.email}
                onChange={(e) =>
                  onChange({
                    ...content,
                    vcard: { ...content.vcard, email: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vc-web" className={labelCls}>
                Site web
              </label>
              <input
                id="vc-web"
                type="url"
                value={content.vcard.website}
                onChange={(e) =>
                  onChange({
                    ...content,
                    vcard: { ...content.vcard, website: e.target.value },
                  })
                }
                className={`${inputCls} font-mono text-[13px]`}
              />
            </div>
          </div>
        )}

        {content.type === 'email' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="em-to" className={labelCls}>
                Destinataire
              </label>
              <input
                id="em-to"
                type="email"
                value={content.email.to}
                onChange={(e) =>
                  onChange({
                    ...content,
                    email: { ...content.email, to: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="em-sub" className={labelCls}>
                Objet
              </label>
              <input
                id="em-sub"
                type="text"
                value={content.email.subject}
                onChange={(e) =>
                  onChange({
                    ...content,
                    email: { ...content.email, subject: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="em-body" className={labelCls}>
                Message pré-rempli
              </label>
              <textarea
                id="em-body"
                rows={3}
                value={content.email.body}
                onChange={(e) =>
                  onChange({
                    ...content,
                    email: { ...content.email, body: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
        )}

        {content.type === 'phone' && (
          <div>
            <label htmlFor="qr-phone" className={labelCls}>
              Numéro de téléphone
            </label>
            <input
              id="qr-phone"
              type="tel"
              value={content.phone}
              onChange={(e) => onChange({ ...content, phone: e.target.value })}
              placeholder="+33 6 12 34 56 78"
              className={`${inputCls} font-mono text-[13px]`}
            />
          </div>
        )}

        {content.type === 'whatsapp' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="wa-num" className={labelCls}>
                Numéro WhatsApp (avec indicatif)
              </label>
              <input
                id="wa-num"
                type="tel"
                value={content.whatsapp.number}
                onChange={(e) =>
                  onChange({
                    ...content,
                    whatsapp: { ...content.whatsapp, number: e.target.value },
                  })
                }
                placeholder="+33 6 12 34 56 78"
                className={`${inputCls} font-mono text-[13px]`}
              />
            </div>
            <div>
              <label htmlFor="wa-msg" className={labelCls}>
                Message initial
              </label>
              <textarea
                id="wa-msg"
                rows={3}
                value={content.whatsapp.message}
                onChange={(e) =>
                  onChange({
                    ...content,
                    whatsapp: { ...content.whatsapp, message: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
