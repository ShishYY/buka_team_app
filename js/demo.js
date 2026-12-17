// Демо-бэкенд на localStorage с тем же интерфейсом, что и у supabase.js.
// Никогда не обращается к Supabase, поэтому тестовые данные не попадают в продакшен.

const KEY = 'bukovel_demo_v1';
export const DEMO_ADMIN_IDS = [1001];

function seed() {
    const now = Date.now();
    const iso = (minAgo) => new Date(now - minAgo * 60000).toISOString();

    return {
        currentId: 1002,
        nextAdjId: 3,
        players: [
            { telegram_id: 1001, name: 'Андрей (админ)', username: 'andrey', photo_url: null },
            { telegram_id: 1002, name: 'Дима', username: 'dima', photo_url: null },
            { telegram_id: 1003, name: 'Макс', username: null, photo_url: null },
            { telegram_id: 1004, name: 'Оля', username: 'olya', photo_url: null },
            { telegram_id: 1005, name: 'Катя', username: null, photo_url: null }
        ],
        completed: [
            { telegram_id: 1003, quest_id: 'jager_snowball', points: 50 },
            { telegram_id: 1003, quest_id: 'snow_olympian', points: 20 },
            { telegram_id: 1004, quest_id: 'mountain_shaman', points: 30 },
            { telegram_id: 1001, quest_id: 'secret_agent', points: 30 }
        ],
        adjustments: [
            { id: 1, telegram_id: 1003, admin_id: 1001, points: 100, reason: 'За лучшее видео дня', created_at: iso(90) },
            { id: 2, telegram_id: 1002, admin_id: 1001, points: -25, reason: 'За нарушение правил', created_at: iso(30) }
        ]
    };
}

export function createDemoApi() {
    let db = load();
    const listeners = new Set();

    function load() {
        try {
            const raw = localStorage.getItem(KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {
            console.warn('Demo state is corrupted, resetting', e);
        }
        return seed();
    }

    function save() {
        localStorage.setItem(KEY, JSON.stringify(db));
        listeners.forEach((fn) => fn('demo'));
    }

    const delay = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 80));

    window.addEventListener('storage', (e) => {
        if (e.key === KEY) {
            db = load();
            listeners.forEach((fn) => fn('demo'));
        }
    });

    return {
        mode: 'demo',

        // ── демо-специфика ──
        demoUsers: () => db.players.map((p) => ({ ...p, isAdmin: DEMO_ADMIN_IDS.includes(p.telegram_id) })),
        currentUser: () => ({ ...db.players.find((p) => p.telegram_id === db.currentId) }),
        switchUser(id) {
            db.currentId = id;
            localStorage.setItem(KEY, JSON.stringify(db));
        },
        reset() {
            db = seed();
            save();
        },

        // ── общий интерфейс ──
        async registerPlayer() {
            return delay();
        },

        async loadPlayers() {
            return delay(
                db.players.map((p) => {
                    const own = db.completed.filter((c) => c.telegram_id === p.telegram_id);
                    const adj = db.adjustments.filter((a) => a.telegram_id === p.telegram_id);

                    return {
                        ...p,
                        score: own.reduce((s, c) => s + c.points, 0) + adj.reduce((s, a) => s + a.points, 0),
                        completed_count: own.length
                    };
                })
            );
        },

        async loadCompleted(telegramId) {
            return delay(db.completed.filter((c) => c.telegram_id === telegramId).map((c) => c.quest_id));
        },

        async completeQuest(telegramId, quest) {
            if (db.completed.some((c) => c.telegram_id === telegramId && c.quest_id === quest.id)) {
                const dup = new Error('DUPLICATE');
                dup.code = 'DUPLICATE';
                throw dup;
            }

            db.completed.push({ telegram_id: telegramId, quest_id: quest.id, points: quest.points });
            await delay();
            save();
        },

        async loadAdjustments() {
            return delay([...db.adjustments].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50));
        },

        async addAdjustment({ telegram_id, admin_id, points, reason }) {
            db.adjustments.push({
                id: db.nextAdjId++,
                telegram_id,
                admin_id,
                points,
                reason,
                created_at: new Date().toISOString()
            });
            await delay();
            save();
        },

        subscribe(onChange, onStatus) {
            listeners.add(onChange);
            onStatus?.('SUBSCRIBED');
            return () => listeners.delete(onChange);
        }
    };
}
