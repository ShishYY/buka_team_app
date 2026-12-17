import { CATEGORIES, QUESTS, categoryTitle } from './quests.js';
import { h, plural } from './ui.js';
import { haptic } from './telegram.js';

const STATUSES = [
    { id: 'all', title: 'Все' },
    { id: 'todo', title: 'Не выполнено' },
    { id: 'done', title: 'Выполнено' }
];

export function renderQuests(root, ctx) {
    const { state } = ctx;
    const { cat, status } = state.filters;

    const list = QUESTS.filter((q) => {
        if (cat !== 'all' && q.category !== cat) return false;
        const done = state.completed.has(q.id);
        if (status === 'todo') return !done;
        if (status === 'done') return done;
        return true;
    });

    const chip = (item, active, onClick) =>
        h('button', { class: `chip${active ? ' active' : ''}`, onclick: onClick }, item.title);

    root.append(
        h(
            'div',
            { class: 'chips scroll-x' },
            CATEGORIES.map((c) =>
                chip(c, c.id === cat, () => {
                    state.filters.cat = c.id;
                    haptic.select();
                    ctx.render(true);
                })
            )
        ),
        h(
            'div',
            { class: 'chips' },
            STATUSES.map((s) =>
                chip(s, s.id === status, () => {
                    state.filters.status = s.id;
                    haptic.select();
                    ctx.render(true);
                })
            )
        )
    );

    if (cat === 'alcohol' || cat === 'all') {
        root.append(
            h('p', { class: 'note' }, '🍹 Очки за алкогольные задания не зависят от количества выпитого. У каждого есть безалкогольная версия.')
        );
    }

    if (list.length === 0) {
        root.append(h('div', { class: 'empty' }, h('div', { class: 'empty-emoji' }, '🏔️'), 'Тут пока пусто. Поменяй фильтры.'));
        return;
    }

    root.append(
        h('div', { class: 'quest-count' }, `${list.length} ${plural(list.length, 'задание', 'задания', 'заданий')}`),
        ...list.map((q) => questCard(q, ctx))
    );
}

function questCard(quest, ctx) {
    const done = ctx.state.completed.has(quest.id);
    const pending = ctx.state.pending.has(quest.id);

    return h(
        'article',
        { class: `card quest${done ? ' done' : ''}` },
        h('div', { class: 'quest-emoji' }, quest.emoji),
        h(
            'div',
            { class: 'quest-body' },
            h('div', { class: 'quest-head' }, h('h3', null, quest.title), h('span', { class: 'pts' }, `+${quest.points}`)),
            h('p', { class: 'desc' }, quest.description),
            quest.alt ? h('p', { class: 'alt' }, `Без алкоголя: ${quest.alt}`) : null,
            h(
                'div',
                { class: 'quest-foot' },
                h('span', { class: 'tag' }, categoryTitle(quest.category)),
                done
                    ? h('span', { class: 'done-mark' }, '✓ Выполнено')
                    : h(
                          'button',
                          { class: 'btn primary small', disabled: pending, onclick: () => ctx.complete(quest) },
                          pending ? '…' : 'Выполнено'
                      )
            )
        )
    );
}
