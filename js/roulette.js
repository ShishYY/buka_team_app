import { CATEGORIES, QUESTS } from './quests.js';
import { h, toast } from './ui.js';
import { haptic } from './telegram.js';

const ITEM_W = 76;
const STRIP_LEN = 36;
const WIN_INDEX = 30;

const rs = { cat: 'all', spinning: false, result: null };

export function isSpinning() {
    return rs.spinning;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function pool(ctx) {
    return QUESTS.filter((q) => (rs.cat === 'all' || q.category === rs.cat) && !ctx.state.completed.has(q.id));
}

export function renderRoulette(root, ctx) {
    if (rs.result && ctx.state.completed.has(rs.result.id)) rs.result = null;

    const available = pool(ctx);
    const win = h('div', { class: 'roulette-window' }, h('div', { class: 'roulette-marker' }));

    win.append(rs.result ? h('div', { class: 'roulette-idle pop' }, rs.result.emoji) : h('div', { class: 'roulette-idle' }, '🎰'));

    const spinBtn = h(
        'button',
        { class: 'btn primary big', disabled: rs.spinning || available.length === 0, onclick: () => spin(win, spinBtn, ctx) },
        rs.spinning ? 'Крутится…' : 'Крутить'
    );

    root.append(
        h(
            'div',
            { class: 'chips scroll-x' },
            CATEGORIES.map((c) =>
                h(
                    'button',
                    {
                        class: `chip${c.id === rs.cat ? ' active' : ''}`,
                        disabled: rs.spinning,
                        onclick: () => {
                            rs.cat = c.id;
                            rs.result = null;
                            haptic.select();
                            ctx.render(true);
                        }
                    },
                    c.title
                )
            )
        ),
        win,
        h('p', { class: 'note center' }, available.length ? `В барабане: ${available.length}` : 'В этой категории всё выполнено 🎉'),
        spinBtn
    );

    if (rs.result) root.append(resultCard(rs.result, ctx));
}

function resultCard(quest, ctx) {
    const pending = ctx.state.pending.has(quest.id);

    return h(
        'article',
        { class: 'card result pop' },
        h('div', { class: 'quest-head' }, h('h3', null, `${quest.emoji} ${quest.title}`), h('span', { class: 'pts' }, `+${quest.points}`)),
        h('p', { class: 'desc' }, quest.description),
        quest.alt ? h('p', { class: 'alt' }, `Без алкоголя: ${quest.alt}`) : null,
        h(
            'div',
            { class: 'result-actions' },
            h(
                'button',
                {
                    class: 'btn ghost',
                    disabled: pending,
                    onclick: () => {
                        rs.result = null;
                        ctx.render(true);
                    }
                },
                'Пропустить'
            ),
            h(
                'button',
                {
                    class: 'btn primary',
                    disabled: pending,
                    onclick: async () => {
                        if (await ctx.complete(quest)) {
                            rs.result = null;
                            ctx.render(true);
                        }
                    }
                },
                pending ? '…' : 'Выполнено'
            )
        )
    );
}

function spin(win, spinBtn, ctx) {
    if (rs.spinning) return;

    const available = pool(ctx);
    if (available.length === 0) {
        toast('Нет доступных заданий в этой категории', 'error');
        return;
    }

    rs.spinning = true;
    rs.result = null;
    spinBtn.disabled = true;
    spinBtn.textContent = 'Крутится…';
    win.parentElement.querySelector('.result')?.remove();
    haptic.tap();

    const winner = pick(available);
    const filler = QUESTS.filter((q) => rs.cat === 'all' || q.category === rs.cat);
    const items = Array.from({ length: STRIP_LEN }, (_, i) => (i === WIN_INDEX ? winner : pick(filler)));

    const strip = h(
        'div',
        { class: 'roulette-strip' },
        items.map((q) => h('div', { class: 'roulette-item' }, q.emoji))
    );

    win.querySelector('.roulette-idle')?.remove();
    win.append(strip);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduce ? 600 : 4200;
    const jitter = Math.random() * 40 - 20;
    const target = -(WIN_INDEX * ITEM_W + ITEM_W / 2 - win.clientWidth / 2) + jitter;

    void strip.offsetWidth; // зафиксировать стартовое положение перед анимацией
    strip.style.transition = `transform ${duration}ms cubic-bezier(.12,.7,.1,1)`;
    strip.style.transform = `translateX(${target}px)`;

    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        rs.spinning = false;
        rs.result = winner;
        haptic.heavy();
        haptic.success();
        ctx.render(true);
    };

    strip.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, duration + 400);
}
