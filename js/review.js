import { QUEST_MAP } from './quests.js';
import { h, avatar, plural } from './ui.js';
import { confirmQueue, confirmersOf, CONFIRMS_NEEDED } from './game.js';

export function renderReview(root, ctx) {
    const { state } = ctx;
    const queue = confirmQueue(state);
    const names = new Map(state.players.map((p) => [p.telegram_id, p]));

    root.append(
        h('h2', { class: 'section-title' }, 'Проверка заданий'),
        h('p', { class: 'note' }, `Подтверди, если видел выполнение. Каждому заданию нужно ${CONFIRMS_NEEDED} ${plural(CONFIRMS_NEEDED, 'подтверждение', 'подтверждения', 'подтверждений')} от других игроков.`)
    );

    if (queue.length === 0) {
        root.append(h('div', { class: 'empty' }, h('div', { class: 'empty-emoji' }, '🙌'), 'Пока нечего подтверждать.'));
        return;
    }

    root.append(
        ...queue.map((sub) => {
            const quest = QUEST_MAP.get(sub.quest_id);
            const owner = names.get(sub.telegram_id);
            const busy = state.pending.has(`c:${sub.telegram_id}:${sub.quest_id}`);
            const count = confirmersOf(state, sub.telegram_id, sub.quest_id).length;

            return h(
                'article',
                { class: 'card quest' },
                h('div', { class: 'quest-emoji' }, quest.emoji),
                h(
                    'div',
                    { class: 'quest-body' },
                    h('div', { class: 'review-owner' }, owner ? avatar(owner, 24) : null, h('span', null, owner?.name ?? `Игрок ${sub.telegram_id}`)),
                    h('div', { class: 'quest-head' }, h('h3', null, quest.title), h('span', { class: 'pts' }, `+${quest.points}`)),
                    h('p', { class: 'desc' }, quest.description),
                    h(
                        'div',
                        { class: 'quest-foot' },
                        h('span', { class: 'tag' }, `${count}/${CONFIRMS_NEEDED}`),
                        h('button', { class: 'btn primary small', disabled: busy, onclick: () => ctx.confirm(sub) }, busy ? '…' : 'Подтверждаю')
                    )
                )
            );
        })
    );
}
