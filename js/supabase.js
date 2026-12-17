// Реальный бэкенд: Supabase (PostgREST + Realtime). Единственный источник истины в продакшене.

export function createLiveApi({ SUPABASE_URL, SUPABASE_KEY }) {
    if (!window.supabase?.createClient) {
        throw new Error('SDK_NOT_LOADED');
    }

    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });

    let channel = null;

    // Ошибки базы приводим к коду, который понимает интерфейс.
    const wrap = (error) => {
        if (error.code === '23505') {
            const dup = new Error('DUPLICATE');
            dup.code = 'DUPLICATE';
            return dup;
        }
        for (const code of ['DAY_NOT_OPEN', 'DAY_NOT_PLANNED', 'ANOTHER_DAY_OPEN', 'NO_QUESTS']) {
            if (String(error.message).includes(code)) {
                const e = new Error(code);
                e.code = code;
                return e;
            }
        }
        return error;
    };

    const check = ({ data, error }) => {
        if (error) throw wrap(error);
        return data;
    };

    const fail = ({ error }) => {
        if (error) throw wrap(error);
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

        async loadGame() {
            const [days, dayQuests, submissions, confirmations, completed] = await Promise.all([
                client.from('game_days').select('*').order('day'),
                client.from('day_quests').select('*'),
                client.from('submissions').select('*'),
                client.from('confirmations').select('*'),
                client.from('completed_quests').select('telegram_id, quest_id')
            ]).then((all) => all.map(check));

            return {
                days,
                dayQuests,
                submissions: submissions.map((r) => ({ ...r, telegram_id: Number(r.telegram_id) })),
                confirmations: confirmations.map((r) => ({
                    ...r,
                    telegram_id: Number(r.telegram_id),
                    confirmer_id: Number(r.confirmer_id)
                })),
                completed: completed.map((r) => ({ telegram_id: Number(r.telegram_id), quest_id: r.quest_id }))
            };
        },

        async submitQuest(telegramId, quest, day) {
            fail(await client.from('submissions').insert({ telegram_id: telegramId, quest_id: quest.id, points: quest.points, day }));
        },

        async confirmQuest(ownerId, questId, confirmerId) {
            fail(await client.from('confirmations').insert({ telegram_id: ownerId, quest_id: questId, confirmer_id: confirmerId }));
        },

        // Админ засчитывает задание сам, минуя подтверждения игроков.
        async adminApprove(ownerId, quest, day) {
            const sub = await client
                .from('submissions')
                .insert({ telegram_id: ownerId, quest_id: quest.id, points: quest.points, day });
            if (sub.error && sub.error.code !== '23505') fail(sub);

            const done = await client
                .from('completed_quests')
                .insert({ telegram_id: ownerId, quest_id: quest.id, points: quest.points });
            if (done.error && done.error.code !== '23505') fail(done);
        },

        async adminRevoke(ownerId, questId) {
            fail(await client.rpc('admin_revoke', { p_telegram_id: ownerId, p_quest_id: questId }));
        },

        async setDayQuests(day, ids) {
            fail(await client.rpc('set_day_quests', { p_day: day, p_ids: ids }));
        },

        async openDay(day) {
            fail(await client.rpc('open_day', { p_day: day }));
        },

        async closeDay(day, adminId) {
            return check(await client.rpc('close_day', { p_day: day, p_admin: adminId }));
        },

        async resetGame() {
            fail(await client.rpc('reset_game'));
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

            for (const table of ['players', 'completed_quests', 'score_adjustments', 'game_days', 'day_quests', 'submissions', 'confirmations']) {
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
