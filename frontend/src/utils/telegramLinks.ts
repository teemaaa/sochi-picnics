/**
 * Открытие t.me-ссылок без похода на https://t.me.
 *
 * Проблема: SDK telegram-web-app.js подключён на всех страницах, поэтому
 * window.Telegram.WebApp.openTelegramLink существует и в обычном браузере.
 * Вне Telegram его реализация просто открывает https://t.me/... в новой вкладке,
 * а t.me в РФ недоступен → ERR_CONNECTION_TIMED_OUT, и пользователь, вернувшись
 * из Telegram, видит мёртвую вкладку.
 *
 * Решение:
 *  - внутри Telegram (есть initData) отдаём ссылку клиенту Telegram;
 *  - в браузере конвертируем t.me-ссылку в нативную схему tg:// и открываем её,
 *    никогда не уходя на https://t.me в текущей вкладке.
 */

const TELEGRAM_HOSTS = /^(t\.me|telegram\.me|www\.t\.me)$/i;

export const isInsideTelegram = (): boolean => {
  const tg = (window as any).Telegram?.WebApp;
  return Boolean(tg && tg.initData);
};

export const isTelegramLink = (href: string): boolean => {
  try {
    return TELEGRAM_HOSTS.test(new URL(href).hostname);
  } catch {
    return false;
  }
};

/** t.me/... → tg://... (или null, если ссылку не знаем как конвертировать). */
export const toTelegramScheme = (href: string): string | null => {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (!TELEGRAM_HOSTS.test(url.hostname)) return null;

  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return null;
  const [first, ...rest] = parts;
  const q = url.searchParams;

  // «Поделиться»: t.me/share/url?url=...&text=...
  if (first.toLowerCase() === 'share' && rest[0]?.toLowerCase() === 'url') {
    const p = new URLSearchParams();
    const sharedUrl = q.get('url');
    const sharedText = q.get('text');
    if (sharedUrl) p.set('url', sharedUrl);
    if (sharedText) p.set('text', sharedText);
    const qs = p.toString();
    return qs ? `tg://msg_url?${qs}` : 'tg://msg_url';
  }

  // Приглашения: t.me/joinchat/<hash>, t.me/+<hash>
  if (first.toLowerCase() === 'joinchat' && rest[0]) {
    return `tg://join?invite=${encodeURIComponent(rest[0])}`;
  }
  if (first.startsWith('+') && first.length > 1) {
    return `tg://join?invite=${encodeURIComponent(first.slice(1))}`;
  }

  // Стикерпаки и темы
  if (first.toLowerCase() === 'addstickers' && rest[0]) {
    return `tg://addstickers?set=${encodeURIComponent(rest[0])}`;
  }
  if (first.toLowerCase() === 'addtheme' && rest[0]) {
    return `tg://theme?slug=${encodeURIComponent(rest[0])}`;
  }

  // Профиль / канал / бот: t.me/<username> (?start=, ?text=, ?startgroup=)
  if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(first)) {
    const p = new URLSearchParams();
    p.set('domain', first);
    for (const key of ['start', 'startgroup', 'text', 'post']) {
      const v = q.get(key);
      if (v) p.set(key, v);
    }
    return `tg://resolve?${p.toString()}`;
  }

  return null;
};

/**
 * Единая точка входа для всех кнопок/ссылок на Telegram.
 * Внутри Telegram открывает штатно, в вебе уходит в tg:// и не трогает t.me.
 */
export const openTelegramUrl = (href: string): void => {
  const tg = (window as any).Telegram?.WebApp;

  if (isInsideTelegram() && typeof tg?.openTelegramLink === 'function') {
    try {
      tg.openTelegramLink(href);
      return;
    } catch {
      /* падаем в веб-ветку ниже */
    }
  }

  const scheme = toTelegramScheme(href);
  if (scheme) {
    // Нативная схема: обрабатывается приложением Telegram локально, без сети к t.me.
    window.location.href = scheme;
    return;
  }

  // Неизвестный тип t.me-ссылки (например, Instant View): открываем в новой
  // вкладке, чтобы не потерять само приложение. В РФ t.me может не открыться.
  window.open(href, '_blank', 'noopener');
};
