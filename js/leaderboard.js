import { h, avatar, formatDate, formatPoints, plural } from './ui.js';

// Очки по убыванию; при равенстве — по Telegram ID (стабильный порядок).
export function sortPlayers(players) {
    return [...players].sort((a, b) => b.score - a.score || a.telegram_id - b.telegram_id);
}

export function renderLeaderboard(root, ctx) {
    const { state } = ctx;
    const sorted = sortPlayers(state.players);

    root.append(h('h2', { class: 'section-title' }, 'Общий рейтинг'));

    if (sorted.length === 0) {
        root.append(h('div', { class: 'empty' }, h('div', { class: 'empty-emoji' }, '🏆'), 'Пока никого нет. Будь первым.'));
    } else {
        root.append(
            h(
                'div',
                { class: 'board' },
                sorted.map((p, i) =>
                    h(
                        'div',
                        { class: `card row place-${i < 3 ? i + 1 : 'n'}${p.telegram_id === state.me.telegram_id ? ' me' : ''}` },
                        h('div', { class: 'place' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)),
                        avatar(p, 40),
                        h(
                            'div',
                            { class: 'row-main' },
                            h('div', { class: 'row-name' }, p.name),
                            h('div', { class: 'row-sub' }, `${p.completed_count} ${plural(p.completed_count, 'задание', 'задания', 'заданий')}`)
                        ),
                        h('div', { class: `row-score${p.score < 0 ? ' neg' : ''}` }, String(p.score))
                    )
                )
            )
        );
    }

    root.append(h('h2', { class: 'section-title' }, 'История начислений'), historyList(state));
}

export function historyList(state) {
    if (state.adjustments.length === 0) {
        return h('div', { class: 'empty small' }, 'Администратор ещё никого не награждал и не штрафовал.');
    }

    const names = new Map(state.players.map((p) => [p.telegram_id, p.name]));

    return h(
        'div',
        { class: 'history' },
        state.adjustments.map((a) =>
            h(
                'div',
                { class: 'history-row' },
                h('span', { class: 'h-name' }, names.get(a.telegram_id) ?? `Игрок ${a.telegram_id}`),
                h('span', { class: `h-pts ${a.points > 0 ? 'plus' : 'minus'}` }, formatPoints(a.points)),
                h('span', { class: 'h-reason' }, a.reason),
                h('span', { class: 'h-date' }, formatDate(a.created_at))
            )
        )
    );
}
