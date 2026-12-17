// Общая логика дней, заявок и подтверждений. Использует состояние app.js, сеть не трогает.

import { QUEST_MAP } from './quests.js';

export const DAYS_TOTAL = 4;
export const QUESTS_PER_DAY = 10;
export const CONFIRMS_NEEDED = 2;
export const PENALTY = 30;

export const subKey = (telegramId, questId) => `${telegramId}:${questId}`;

export function openDay(state) {
    return state.days.find((d) => d.status === 'open') ?? null;
}

export function dayQuestIds(state, day) {
    return state.dayQuests.get(day) ?? [];
}

// Все задания, закреплённые за любым днём (в рулетку они не попадают).
export function assignedQuestIds(state) {
    const all = new Set();
    for (const ids of state.dayQuests.values()) ids.forEach((id) => all.add(id));
    return all;
}

export function isCredited(state, telegramId, questId) {
    return state.creditedKeys.has(subKey(telegramId, questId));
}

export function confirmersOf(state, telegramId, questId) {
    return state.confirmations
        .filter((c) => c.telegram_id === telegramId && c.quest_id === questId)
        .map((c) => c.confirmer_id);
}

// Статус задания для игрока: none | pending | done
export function questStatus(state, telegramId, questId) {
    if (isCredited(state, telegramId, questId)) return { kind: 'done', confirms: CONFIRMS_NEEDED };

    const sub = state.submissions.find((s) => s.telegram_id === telegramId && s.quest_id === questId);
    if (!sub) return { kind: 'none', confirms: 0 };

    return { kind: 'pending', confirms: confirmersOf(state, telegramId, questId).length, sub };
}

// Чужие заявки, которые я ещё могу подтвердить.
export function confirmQueue(state) {
    const me = state.me.telegram_id;
    const open = openDay(state);

    return state.submissions
        .filter((s) => {
            if (s.telegram_id === me) return false;
            if (isCredited(state, s.telegram_id, s.quest_id)) return false;
            if (s.day !== null && s.day !== open?.day) return false;
            return !confirmersOf(state, s.telegram_id, s.quest_id).includes(me);
        })
        .filter((s) => QUEST_MAP.has(s.quest_id))
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// Кто и сколько получит штрафа, если закрыть день сейчас.
export function penaltyPreview(state, day) {
    const ids = dayQuestIds(state, day);

    return state.players
        .map((p) => {
            const missed = ids.filter((id) => !isCredited(state, p.telegram_id, id)).length;
            return { player: p, missed, points: -PENALTY * missed };
        })
        .filter((r) => r.missed > 0);
}
