import { h, avatar, confirmDialog, toast, pointsFx, formatPoints } from './ui.js';
import { historyList, sortPlayers } from './leaderboard.js';
import { haptic } from './telegram.js';
import { CATEGORIES, QUESTS, QUEST_MAP } from './quests.js';
import { openDay, dayQuestIds, questStatus, penaltyPreview, QUESTS_PER_DAY, PENALTY } from './game.js';

const QUICK = [10, 25, 50, 100, 200];
const MAX_POINTS = 1000000;

const as = { selectedId: null, quick: null, custom: '', reason: '', error: '', busy: false, pickDay: null, pickSel: new Set() };

const DAY_STATUS = { planned: 'Не открыт', open: 'Идёт сейчас', closed: 'Закрыт' };
const ERRORS = {
    DAY_NOT_PLANNED: 'Набор можно менять только у ещё не открытого дня.',
    ANOTHER_DAY_OPEN: 'Сначала закройте текущий день.',
    NO_QUESTS: 'Для этого дня не выбраны задания.',
    DUPLICATE: 'Одно из заданий уже закреплено за другим днём.'
};

function getAmount() {
    const raw = as.custom.trim();
    if (raw !== '') {
        if (!/^\d+$/.test(raw)) return NaN;
        return Number(raw);
    }
    return as.quick;
}

export function renderAdmin(root, ctx) {
    const { state } = ctx;
    if (!state.isAdmin) return;

    if (!state.players.some((p) => p.telegram_id === as.selectedId)) as.selectedId = null;

    const players = sortPlayers(state.players);

    root.append(
        h('h2', { class: 'section-title' }, 'Дни игры'),
        ...state.days.map((d) => dayCard(d, ctx)),
        h('h2', { class: 'section-title' }, 'Игрок'),
        h(
            'div',
            { class: 'board' },
            players.map((p) =>
                h(
                    'button',
                    {
                        class: `card row pick${p.telegram_id === as.selectedId ? ' selected' : ''}`,
                        onclick: () => {
                            as.selectedId = p.telegram_id;
                            as.error = '';
                            haptic.select();
                            ctx.render(true);
                        }
                    },
                    avatar(p, 36),
                    h('div', { class: 'row-main' }, h('div', { class: 'row-name' }, p.name)),
                    h('div', { class: `row-score${p.score < 0 ? ' neg' : ''}` }, String(p.score))
                )
            )
        ),
        h('h2', { class: 'section-title' }, 'Очки'),
        h(
            'div',
            { class: 'chips' },
            QUICK.map((n) =>
                h(
                    'button',
                    {
                        class: `chip${as.quick === n && as.custom.trim() === '' ? ' active' : ''}`,
                        onclick: () => {
                            as.quick = n;
                            as.custom = '';
                            haptic.select();
                            ctx.render(true);
                        }
                    },
                    String(n)
                )
            )
        ),
        h('input', {
            class: 'input',
            type: 'text',
            inputmode: 'numeric',
            placeholder: 'Или своё число очков',
            maxlength: '7',
            value: as.custom,
            oninput: (e) => {
                as.custom = e.target.value;
            }
        }),
        h('input', {
            class: 'input',
            type: 'text',
            placeholder: 'Причина (обязательно)',
            maxlength: '200',
            value: as.reason,
            oninput: (e) => {
                as.reason = e.target.value;
            }
        }),
        as.error ? h('p', { class: 'form-error' }, as.error) : null,
        h(
            'div',
            { class: 'result-actions' },
            h('button', { class: 'btn danger', disabled: as.busy, onclick: () => submit(-1, ctx) }, 'Забрать очки'),
            h('button', { class: 'btn primary', disabled: as.busy, onclick: () => submit(1, ctx) }, 'Начислить очки')
        ),
        h('h2', { class: 'section-title' }, 'История операций'),
        historyList(state),
        h('h2', { class: 'section-title' }, 'Опасная зона'),
        h('button', { class: 'btn danger', disabled: as.busy, onclick: () => resetGame(ctx) }, 'Сбросить игру')
    );

    const selected = state.players.find((p) => p.telegram_id === as.selectedId);
    if (selected) root.insertBefore(playerQuests(selected, ctx), findTitle(root, 'Очки'));
}

function findTitle(root, text) {
    return [...root.querySelectorAll('.section-title')].find((el) => el.textContent === text) ?? null;
}

// ───────────── дни ─────────────

async function run(ctx, fn, okText) {
    if (as.busy) return;
    as.busy = true;
    ctx.render(true);

    try {
        await fn();
        haptic.success();
        if (okText) toast(okText, 'success');
        await ctx.refresh();
    } catch (e) {
        console.error(e);
        toast(ERRORS[e.code] ?? 'Не удалось выполнить. Проверьте соединение и повторите.', 'error');
        haptic.error();
    } finally {
        as.busy = false;
        ctx.render(true);
    }
}

function dayCard(d, ctx) {
    const { state } = ctx;
    const ids = dayQuestIds(state, d.day);
    const editing = as.pickDay === d.day;

    const buttons = [];

    if (d.status === 'planned') {
        buttons.push(
            h(
                'button',
                {
                    class: 'btn ghost small',
                    disabled: as.busy,
                    onclick: () => {
                        as.pickDay = editing ? null : d.day;
                        as.pickSel = new Set(ids);
                        ctx.render(true);
                    }
                },
                editing ? 'Свернуть' : 'Выбрать задания'
            ),
            h(
                'button',
                {
                    class: 'btn primary small',
                    disabled: as.busy || ids.length === 0 || !!openDay(state),
                    onclick: async () => {
                        if (!(await confirmDialog({ title: `Открыть день ${d.day}?`, lines: ['Игроки сразу увидят задания дня.'], okText: 'Открыть' }))) return;
                        run(ctx, () => ctx.api.openDay(d.day), `День ${d.day} открыт`);
                    }
                },
                'Открыть'
            )
        );
    } else if (d.status === 'open') {
        buttons.push(h('button', { class: 'btn danger small', disabled: as.busy, onclick: () => closeDay(d.day, ctx) }, 'Закрыть день'));
    }

    return h(
        'div',
        { class: `card day-admin${d.status === 'open' ? ' selected' : ''}` },
        h(
            'div',
            { class: 'row' },
            h('div', { class: 'row-main' }, h('div', { class: 'row-name' }, `День ${d.day}`), h('div', { class: 'row-sub' }, `${DAY_STATUS[d.status]} · заданий: ${ids.length}/${QUESTS_PER_DAY}`)),
            h('div', { class: 'day-btns' }, buttons)
        ),
        editing ? picker(d.day, ctx) : null
    );
}

function picker(day, ctx) {
    const { state } = ctx;
    const takenElsewhere = new Set();
    for (const [dd, ids] of state.dayQuests) if (dd !== day) ids.forEach((id) => takenElsewhere.add(id));

    const toggle = (id) => {
        if (as.pickSel.has(id)) as.pickSel.delete(id);
        else if (as.pickSel.size < QUESTS_PER_DAY) as.pickSel.add(id);
        haptic.select();
        ctx.render(true);
    };

    const groups = CATEGORIES.filter((c) => c.id !== 'all').map((c) => {
        const list = QUESTS.filter((q) => q.category === c.id);

        return h(
            'div',
            null,
            h('div', { class: 'picker-cat' }, c.title + (c.id === 'crazy' ? ' (уйдут из рулетки)' : '')),
            list.map((q) => {
                const taken = takenElsewhere.has(q.id);

                return h(
                    'button',
                    {
                        class: `row pick-item${as.pickSel.has(q.id) ? ' selected' : ''}${taken ? ' taken' : ''}`,
                        disabled: taken,
                        onclick: () => toggle(q.id)
                    },
                    h('span', { class: 'pick-mark' }, as.pickSel.has(q.id) ? '☑' : taken ? '—' : '☐'),
                    h('span', { class: 'row-main' }, `${q.emoji} ${q.title}`),
                    h('span', { class: 'pts' }, `+${q.points}`)
                );
            })
        );
    });

    const ready = as.pickSel.size === QUESTS_PER_DAY;

    return h(
        'div',
        { class: 'picker' },
        h('p', { class: 'note' }, `Выбрано ${as.pickSel.size} из ${QUESTS_PER_DAY}`),
        ...groups,
        h(
            'button',
            {
                class: 'btn primary',
                disabled: as.busy || !ready,
                onclick: () =>
                    run(
                        ctx,
                        async () => {
                            await ctx.api.setDayQuests(day, [...as.pickSel]);
                            as.pickDay = null;
                        },
                        `Набор дня ${day} сохранён`
                    )
            },
            'Сохранить набор'
        )
    );
}

async function closeDay(day, ctx) {
    const preview = penaltyPreview(ctx.state, day);
    const lines = preview.length
        ? [`Штраф −${PENALTY} за каждое незасчитанное задание:`, ...preview.map((r) => `${r.player.name}: ${r.points} (${r.missed})`)]
        : ['Штрафов нет, все выполнили всё.'];

    const next = ctx.state.days.find((d) => d.day === day + 1);
    if (next && dayQuestIds(ctx.state, next.day).length) lines.push(`Сразу откроется день ${next.day}.`);

    if (!(await confirmDialog({ title: `Закрыть день ${day}?`, lines, okText: 'Закрыть день', danger: preview.length > 0 }))) return;

    run(ctx, () => ctx.api.closeDay(day, ctx.state.me.telegram_id), `День ${day} закрыт`);
}

async function resetGame(ctx) {
    const first = await confirmDialog({
        title: 'Сбросить игру?',
        lines: ['Будут удалены все выполнения, подтверждения, штрафы, начисления и наборы заданий. Игроки останутся.'],
        okText: 'Продолжить',
        danger: true
    });
    if (!first) return;

    const second = await confirmDialog({ title: 'Точно сбросить?', lines: ['Это нельзя отменить.'], okText: 'Да, сбросить всё', danger: true });
    if (!second) return;

    as.pickDay = null;
    as.pickSel = new Set();
    run(ctx, () => ctx.api.resetGame(), 'Игра сброшена');
}

// ───────────── задания выбранного игрока ─────────────

function playerQuests(player, ctx) {
    const { state } = ctx;
    const day = openDay(state);
    const ids = new Set(day ? dayQuestIds(state, day.day) : []);

    for (const sub of state.submissions) if (sub.telegram_id === player.telegram_id && sub.day === null) ids.add(sub.quest_id);

    const rows = [...ids]
        .filter((id) => QUEST_MAP.has(id))
        .map((id) => {
            const quest = QUEST_MAP.get(id);
            const st = questStatus(state, player.telegram_id, id);
            const dayOfQuest = state.submissions.find((s) => s.telegram_id === player.telegram_id && s.quest_id === id)?.day ?? day?.day ?? null;

            const label = st.kind === 'done' ? '✓ Засчитано' : st.kind === 'pending' ? `⏳ ${st.confirms}/2` : 'Не сдано';

            return h(
                'div',
                { class: 'card row' },
                h('div', { class: 'row-main' }, h('div', { class: 'row-name' }, `${quest.emoji} ${quest.title}`), h('div', { class: 'row-sub' }, `${label} · +${quest.points}`)),
                h(
                    'div',
                    { class: 'day-btns' },
                    st.kind !== 'done'
                        ? h('button', { class: 'btn primary small', disabled: as.busy, onclick: () => run(ctx, () => ctx.api.adminApprove(player.telegram_id, quest, dayOfQuest), 'Засчитано') }, 'Засчитать')
                        : null,
                    st.kind !== 'none'
                        ? h('button', { class: 'btn danger small', disabled: as.busy, onclick: () => run(ctx, () => ctx.api.adminRevoke(player.telegram_id, quest.id), 'Отменено') }, 'Отменить')
                        : null
                )
            );
        });

    return h(
        'div',
        null,
        h('h2', { class: 'section-title' }, `Задания: ${player.name}`),
        rows.length ? h('div', { class: 'board' }, rows) : h('div', { class: 'empty small' }, 'Нет открытого дня и заявок из рулетки.')
    );
}

async function submit(sign, ctx) {
    if (as.busy) return;

    const { state, api } = ctx;
    const player = state.players.find((p) => p.telegram_id === as.selectedId);
    const amount = getAmount();
    const reason = as.reason.trim();

    as.error = '';
    if (!player) as.error = 'Выберите игрока.';
    else if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_POINTS) as.error = `Количество очков — целое число от 1 до ${MAX_POINTS}.`;
    else if (!reason) as.error = 'Укажите причину.';

    if (as.error) {
        haptic.error();
        ctx.render(true);
        return;
    }

    const points = sign * amount;
    const ok = await confirmDialog({
        title: points > 0 ? 'Начислить очки?' : 'Забрать очки?',
        lines: [`Игрок: ${player.name}`, `Очки: ${formatPoints(points)}`, `Причина: ${reason}`],
        okText: points > 0 ? 'Начислить' : 'Забрать',
        danger: points < 0
    });
    if (!ok) return;

    as.busy = true;
    ctx.render(true);

    try {
        await api.addAdjustment({ telegram_id: player.telegram_id, admin_id: state.me.telegram_id, points, reason });
        as.quick = null;
        as.custom = '';
        as.reason = '';
        haptic.success();
        pointsFx(formatPoints(points), points < 0);
        toast(`${player.name}: ${formatPoints(points)}`, 'success');
        await ctx.refresh();
    } catch (e) {
        console.error(e);
        as.error = 'Не удалось сохранить операцию. Проверьте соединение и повторите.';
        haptic.error();
    } finally {
        as.busy = false;
        ctx.render(true);
    }
}
