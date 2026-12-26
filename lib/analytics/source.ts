// Clasificaciones cerradas: ni la URL ni el contenido libre de utm_source llegan al informe.
const channels = [
  { label: 'WhatsApp', campaigns: ['whatsapp', 'wa'], domains: ['whatsapp.com', 'wa.me'] },
  { label: 'Buscadores', campaigns: ['google', 'bing', 'duckduckgo', 'yahoo', 'baidu', 'ecosia'], domains: ['bing.com', 'duckduckgo.com', 'search.yahoo.com', 'baidu.com', 'ecosia.org'] },
  { label: 'Redes sociales', campaigns: ['facebook', 'fb', 'instagram', 'ig', 'tiktok', 'twitter', 'x', 'youtube', 'linkedin', 'telegram', 'reddit'], domains: ['facebook.com', 'fb.com', 'instagram.com', 'tiktok.com', 'twitter.com', 'x.com', 't.co', 'youtube.com', 'youtu.be', 'linkedin.com', 't.me', 'telegram.org', 'reddit.com'] },
  { label: 'Correo', campaigns: ['mail', 'email', 'newsletter', 'correo'], domains: ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'mail.yahoo.com'] },
];

export function sourceCategory(ownHostname: string, referrer: unknown, campaign: unknown) {
  if (typeof campaign === 'string' && campaign.length <= 32) {
    const key = campaign.trim().toLowerCase();
    const channel = channels.find(({ campaigns }) => campaigns.includes(key));
    if (channel) return channel.label;
  }

  const direct = 'Directo o sin referencia';
  if (typeof referrer !== 'string' || !referrer || referrer.length > 2048) return direct;
  let url: URL;
  try { url = new URL(referrer); } catch { return direct; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return direct;
  const host = url.hostname.replace(/\.$/, '').replace(/^www\./, '');
  const ownHost = ownHostname.replace(/^www\./, '');
  const matches = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (matches(ownHost) || matches('vercel.app')) return direct;
  if (/^google\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/.test(host)) return 'Buscadores';
  return channels.find(({ domains }) => domains.some(matches))?.label ?? 'Otra referencia';
}

export function allowedSource(source: unknown) {
  if (source === 'Otra referencia' || source === 'Directo o sin referencia') return source;
  return channels.find(channel => channel.label === source)?.label ?? '';
}
