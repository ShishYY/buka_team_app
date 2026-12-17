// Публичная конфигурация. Секретные ключи (service_role, токен бота) сюда класть НЕЛЬЗЯ.
export const CONFIG = {
    SUPABASE_URL: '',
    SUPABASE_KEY: '', // publishable key или legacy anon key
    ADMIN_IDS: [], // Telegram ID администраторов, например [123456789]
    APP_NAME: 'BUKOVEL: NO BRAKES',
    LEADERBOARD_REFRESH_MS: 30000,
    DEV_MODE: true // true = демо-режим на localStorage, Supabase не используется. В продакшене поставить false
};
