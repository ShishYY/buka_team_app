// Реальный бэкенд: Supabase (PostgREST + Realtime). Единственный источник истины в продакшене.

export function createLiveApi({ SUPABASE_URL, SUPABASE_KEY }) {
    if (!window.supabase?.createClient) {
        throw new Error('SDK_NOT_LOADED');
    }

    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });

    let channel = null;

    const check = ({ data, error }) => {
        if (error) throw error;
        return data;
    };

    return {
        mode: 'live',

        async registerPlayer(user) {
            check(
                await client.from('players').upsert({
                    telegram_id: user.telegram_id,
                    name: user.name,
                    username: user.username,
                    photo_url: user.photo_url
                })
            );
        },

        async loadPlayers() {
            const rows = check(await client.from('leaderboard').select('*'));
            return rows.map((r) => ({
                ...r,
                telegram_id: Number(r.telegram_id),
                score: Number(r.score),
                completed_count: Number(r.completed_count)
            }));
        },

        async loadCompleted(telegramId) {
            const rows = check(await client.from('completed_quests').select('quest_id').eq('telegram_id', telegramId));
            return rows.map((r) => r.quest_id);
        },

        async completeQuest(telegramId, quest) {
            const { error } = await client
                .from('completed_quests')
                .insert({ telegram_id: telegramId, quest_id: quest.id, points: quest.points });

            if (error) {
                if (error.code === '23505') {
                    const dup = new Error('DUPLICATE');
                    dup.code = 'DUPLICATE';
                    throw dup;
                }
                throw error;
            }
        },

        async loadAdjustments() {
            return check(
                await client.from('score_adjustments').select('*').order('created_at', { ascending: false }).limit(50)
            ).map((r) => ({ ...r, telegram_id: Number(r.telegram_id), admin_id: Number(r.admin_id) }));
        },

        async addAdjustment({ telegram_id, admin_id, points, reason }) {
            check(await client.from('score_adjustments').insert({ telegram_id, admin_id, points, reason }));
        },

        // Один канал на всё приложение; повторный вызов не создаёт дубликат подписки.
        subscribe(onChange, onStatus) {
            if (channel) return () => {};

            channel = client.channel('bukovel-main');

            for (const table of ['players', 'completed_quests', 'score_adjustments']) {
                channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange(table));
            }

            channel.subscribe((status) => onStatus?.(status));

            return () => {
                if (!channel) return;
                client.removeChannel(channel);
                channel = null;
            };
        }
    };
}
