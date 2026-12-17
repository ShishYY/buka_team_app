// Публичная конфигурация. Секретные ключи (service_role, токен бота) сюда класть НЕЛЬЗЯ.
export const CONFIG = {
    SUPABASE_URL: 'https://amwqbtlyfbxwacnihskv.supabase.co',
    SUPABASE_KEY: 'sb_publishable_spxug8R21NmsUzDeNhKzUg_JvJIhO3A', // publishable key или legacy anon key
    ADMIN_IDS: [306235068], // Telegram ID администраторов, например [123456789]
    APP_NAME: 'BUKOVEL: NO BRAKES',
    LEADERBOARD_REFRESH_MS: 30000,
    DEV_MODE: false // true = демо-режим на localStorage, Supabase не используется. В продакшене поставить false
};
