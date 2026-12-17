import { h, avatar, confirmDialog, toast, pointsFx, formatPoints } from './ui.js';
import { historyList, sortPlayers } from './leaderboard.js';
import { haptic } from './telegram.js';

const QUICK = [10, 25, 50, 100, 200];
const MAX_POINTS = 1000000;

const as = { selectedId: null, quick: null, custom: '', reason: '', error: '', busy: false };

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
        historyList(state)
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
