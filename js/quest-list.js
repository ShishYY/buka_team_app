import { QUEST_MAP, categoryTitle } from './quests.js';
import { h } from './ui.js';
import { openDay, dayQuestIds, questStatus, DAYS_TOTAL, CONFIRMS_NEEDED, PENALTY } from './game.js';
import { subKey } from './game.js';

export function renderToday(root, ctx) {
    const { state } = ctx;
    const day = openDay(state);

    if (!day) {
        const allClosed = state.days.length > 0 && state.days.every((d) => d.status === 'closed');
        const emoji = allClosed ? '🏁' : '⏳';
        const text = allClosed
            ? 'Игра окончена. Итоги смотри во вкладке «Рейтинг».'
            : 'Сегодняшние задания ещё не открыты. Админ запустит день, и они появятся здесь.';

        root.append(h('div', { class: 'empty' }, h('div', { class: 'empty-emoji' }, emoji), text));
        return;
    }

    const ids = dayQuestIds(state, day.day).filter((id) => QUEST_MAP.has(id));
    const me = state.me.telegram_id;
    const doneCount = ids.filter((id) => questStatus(state, me, id).kind === 'done').length;

    root.append(
        h('h2', { class: 'section-title' }, `День ${day.day} из ${DAYS_TOTAL}`),
        h(
            'div',
            { class: 'card day-card' },
            h('div', { class: 'day-progress' }, `${doneCount} из ${ids.length} засчитано`),
            h('div', { class: 'progress' }, h('span', { style: `width:${ids.length ? (doneCount / ids.length) * 100 : 0}%` })),
            h(
                'p',
                { class: 'note' },
                `Нажми «Сделал», а двое других игроков подтвердят. Когда админ закроет день, за каждое незасчитанное задание будет штраф −${PENALTY}.`
            )
        )
    );

    if (state.players.length < CONFIRMS_NEEDED + 1) {
        root.append(h('p', { class: 'form-error' }, `Для подтверждений нужно минимум ${CONFIRMS_NEEDED + 1} игрока. Пока подтвердить сможет только админ.`));
    }

    root.append(...ids.map((id) => questCard(QUEST_MAP.get(id), day.day, ctx)));
}

function questCard(quest, day, ctx) {
    const me = ctx.state.me.telegram_id;
    const status = questStatus(ctx.state, me, quest.id);
    const busy = ctx.state.pending.has(subKey(me, quest.id));

    let action;
    if (status.kind === 'done') action = h('span', { class: 'done-mark' }, '✓ Засчитано');
    else if (status.kind === 'pending') action = h('span', { class: 'wait-mark' }, `⏳ Ждёт подтверждений ${status.confirms}/${CONFIRMS_NEEDED}`);
    else action = h('button', { class: 'btn primary small', disabled: busy, onclick: () => ctx.submit(quest, day) }, busy ? '…' : 'Сделал');

    return h(
        'article',
        { class: `card quest${status.kind === 'done' ? ' done' : ''}` },
        h('div', { class: 'quest-emoji' }, quest.emoji),
        h(
            'div',
            { class: 'quest-body' },
            h('div', { class: 'quest-head' }, h('h3', null, quest.title), h('span', { class: 'pts' }, `+${quest.points}`)),
            h('p', { class: 'desc' }, quest.description),
            quest.alt ? h('p', { class: 'alt' }, `Без алкоголя: ${quest.alt}`) : null,
            h('div', { class: 'quest-foot' }, h('span', { class: 'tag' }, categoryTitle(quest.category)), action)
        )
    );
}
