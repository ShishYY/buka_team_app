const tg = window.Telegram?.WebApp ?? null;

export function initTelegram() {
    if (!tg) return;
    try {
        tg.ready();
        tg.expand();
        tg.setHeaderColor?.('#0e0f12');
        tg.setBackgroundColor?.('#0e0f12');
        tg.setBottomBarColor?.('#121317');
    } catch (e) {
        console.warn('Telegram init warning', e);
    }
}

export function getTelegramUser() {
    const u = tg?.initDataUnsafe?.user;
    if (!u || !u.id) return null;

    const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || String(u.id);

    return {
        telegram_id: u.id,
        name,
        username: u.username ?? null,
        photo_url: u.photo_url ?? null
    };
}

function safe(fn) {
    try {
        fn();
    } catch (e) {
        /* haptic недоступен — не критично */
    }
}

export const haptic = {
    tap: () => safe(() => tg?.HapticFeedback?.impactOccurred('light')),
    heavy: () => safe(() => tg?.HapticFeedback?.impactOccurred('heavy')),
    select: () => safe(() => tg?.HapticFeedback?.selectionChanged()),
    success: () => safe(() => tg?.HapticFeedback?.notificationOccurred('success')),
    error: () => safe(() => tg?.HapticFeedback?.notificationOccurred('error'))
};
