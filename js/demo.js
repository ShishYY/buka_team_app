// Демо-бэкенд на localStorage с тем же интерфейсом, что и у supabase.js.
// Никогда не обращается к Supabase, поэтому тестовые данные не попадают в продакшен.

import { QUESTS } from './quests.js';
import { CONFIRMS_NEEDED, PENALTY, DAYS_TOTAL } from './game.js';

const KEY = 'bukovel_demo_v2';
export const DEMO_ADMIN_IDS = [1001];

function seed() {
    const now = Date.now();
    const iso = (minAgo) => new Date(now - minAgo * 60000).toISOString();
    const day1 = QUESTS.slice(0, 10);

    return {
        currentId: 1002,
        nextAdjId: 2,
        players: [
            { telegram_id: 1001, name: 'Андрей (админ)', username: 'andrey', photo_url: null },
            { telegram_id: 1002, name: 'Дима', username: 'dima', photo_url: null },
            { telegram_id: 1003, name: 'Макс', username: null, photo_url: null },
            { telegram_id: 1004, name: 'Оля', username: 'olya', photo_url: null },
            { telegram_id: 1005, name: 'Катя', username: null, photo_url: null }
        ],
        days: Array.from({ length: DAYS_TOTAL }, (_, i) => ({
            day: i + 1,
            status: i === 0 ? 'open' : 'planned',
            opened_at: i === 0 ? iso(120) : null,
            closed_at: null
        })),
        dayQuests: day1.map((q) => ({ day: 1, quest_id: q.id })),
        submissions: [
            { telegram_id: 1003, quest_id: day1[0].id, points: day1[0].points, day: 1, created_at: iso(60) },
            { telegram_id: 1004, quest_id: day1[1].id, points: day1[1].points, day: 1, created_at: iso(50) }
        ],
        confirmations: [{ telegram_id: 1003, quest_id: day1[0].id, confirmer_id: 1004, created_at: iso(40) }],
        completed: [],
        adjustments: [
            { id: 1, telegram_id: 1003, admin_id: 1001, points: 100, reason: 'За лучшее видео дня', created_at: iso(90) }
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

    const coded = (code) => {
        const e = new Error(code);
        e.code = code;
        return e;
    };

    const dayOf = (day) => db.days.find((d) => d.day === day);
    const isOpen = (day) => day === null || dayOf(day)?.status === 'open';
    const credited = (tid, qid) => db.completed.some((c) => c.telegram_id === tid && c.quest_id === qid);

    function credit(sub) {
        if (!credited(sub.telegram_id, sub.quest_id)) {
            db.completed.push({ telegram_id: sub.telegram_id, quest_id: sub.quest_id, points: sub.points });
        }
    }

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

        async loadGame() {
            return delay({
                days: db.days.map((d) => ({ ...d })),
                dayQuests: db.dayQuests.map((d) => ({ ...d })),
                submissions: db.submissions.map((s) => ({ ...s })),
                confirmations: db.confirmations.map((c) => ({ ...c })),
                completed: db.completed.map((c) => ({ telegram_id: c.telegram_id, quest_id: c.quest_id }))
            });
        },

        async submitQuest(telegramId, quest, day) {
            if (!isOpen(day)) throw coded('DAY_NOT_OPEN');
            if (db.submissions.some((s) => s.telegram_id === telegramId && s.quest_id === quest.id)) throw coded('DUPLICATE');

            db.submissions.push({
                telegram_id: telegramId,
                quest_id: quest.id,
                points: quest.points,
                day,
                created_at: new Date().toISOString()
            });
            await delay();
            save();
        },

        async confirmQuest(ownerId, questId, confirmerId) {
            const sub = db.submissions.find((s) => s.telegram_id === ownerId && s.quest_id === questId);
            if (!sub) throw coded('NO_SUBMISSION');
            if (!isOpen(sub.day)) throw coded('DAY_NOT_OPEN');
            if (
                ownerId === confirmerId ||
                db.confirmations.some((c) => c.telegram_id === ownerId && c.quest_id === questId && c.confirmer_id === confirmerId)
            ) {
                throw coded('DUPLICATE');
            }

            db.confirmations.push({ telegram_id: ownerId, quest_id: questId, confirmer_id: confirmerId, created_at: new Date().toISOString() });

            const count = db.confirmations.filter((c) => c.telegram_id === ownerId && c.quest_id === questId).length;
            if (count >= CONFIRMS_NEEDED) credit(sub);

            await delay();
            save();
        },

        async adminApprove(ownerId, quest, day) {
            let sub = db.submissions.find((s) => s.telegram_id === ownerId && s.quest_id === quest.id);
            if (!sub) {
                sub = { telegram_id: ownerId, quest_id: quest.id, points: quest.points, day, created_at: new Date().toISOString() };
                db.submissions.push(sub);
            }
            credit(sub);
            await delay();
            save();
        },

        async adminRevoke(ownerId, questId) {
            db.completed = db.completed.filter((c) => !(c.telegram_id === ownerId && c.quest_id === questId));
            db.confirmations = db.confirmations.filter((c) => !(c.telegram_id === ownerId && c.quest_id === questId));
            db.submissions = db.submissions.filter((s) => !(s.telegram_id === ownerId && s.quest_id === questId));
            await delay();
            save();
        },

        async setDayQuests(day, ids) {
            if (dayOf(day)?.status !== 'planned') throw coded('DAY_NOT_PLANNED');
            const taken = new Set(db.dayQuests.filter((d) => d.day !== day).map((d) => d.quest_id));
            if (ids.some((id) => taken.has(id))) throw coded('DUPLICATE');

            db.dayQuests = db.dayQuests.filter((d) => d.day !== day).concat(ids.map((quest_id) => ({ day, quest_id })));
            await delay();
            save();
        },

        async openDay(day) {
            if (db.days.some((d) => d.status === 'open')) throw coded('ANOTHER_DAY_OPEN');
            if (!db.dayQuests.some((d) => d.day === day)) throw coded('NO_QUESTS');
            if (dayOf(day)?.status !== 'planned') throw coded('DAY_NOT_PLANNED');

            Object.assign(dayOf(day), { status: 'open', opened_at: new Date().toISOString() });
            await delay();
            save();
        },

        async closeDay(day, adminId) {
            const d = dayOf(day);
            if (d?.status !== 'open') throw coded('DAY_NOT_OPEN');

            d.status = 'closed';
            d.closed_at = new Date().toISOString();

            const ids = db.dayQuests.filter((q) => q.day === day).map((q) => q.quest_id);
            let fined = 0;

            for (const p of db.players) {
                const missed = ids.filter((id) => !credited(p.telegram_id, id)).length;
                if (missed === 0) continue;

                fined++;
                db.adjustments.push({
                    id: db.nextAdjId++,
                    telegram_id: p.telegram_id,
                    admin_id: adminId,
                    points: -PENALTY * missed,
                    reason: `Штраф за день ${day}: не выполнено ${missed}`,
                    created_at: new Date().toISOString()
                });
            }

            const next = dayOf(day + 1);
            if (next?.status === 'planned' && db.dayQuests.some((q) => q.day === next.day)) {
                Object.assign(next, { status: 'open', opened_at: new Date().toISOString() });
            }

            await delay();
            save();
            return fined;
        },

        async resetGame() {
            db.confirmations = [];
            db.submissions = [];
            db.completed = [];
            db.adjustments = [];
            db.dayQuests = [];
            db.days.forEach((d) => Object.assign(d, { status: 'planned', opened_at: null, closed_at: null }));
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
