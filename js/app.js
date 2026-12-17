import { CONFIG } from './config.js';
import { initTelegram, getTelegramUser, haptic } from './telegram.js';
import { createLiveApi } from './supabase.js';
import { createDemoApi, DEMO_ADMIN_IDS } from './demo.js';
import { h, clear, avatar, toast, pointsFx, confirmDialog, plural } from './ui.js';
import { renderToday } from './quest-list.js';
import { renderReview } from './review.js';
import { showRules } from './rules.js';
import { subKey, confirmQueue, CONFIRMS_NEEDED } from './game.js';
import { QUEST_MAP } from './quests.js';
import { renderRoulette, isSpinning } from './roulette.js';
import { renderLeaderboard, sortPlayers } from './leaderboard.js';
import { renderAdmin } from './admin.js';

const $ = (id) => document.getElementById(id);
const view = $('view');

const state = {
    me: null,
    isAdmin: false,
    players: [],
    completed: new Set(),
    creditedKeys: new Set(),
    days: [],
    dayQuests: new Map(),
    submissions: [],
    confirmations: [],
    adjustments: [],
    pending: new Set(),
    tab: 'today',
    stale: false,
    realtimeDown: false,
    ready: false
};

let api = null;
let unsubscribe = null;
let pollTimer = null;
let refreshTimer = null;
let refreshSeq = 0;
let pendingRender = false;
let booting = false;

const ctx = { state, render, refresh, submit: submitQuest, confirm: confirmSubmission, get api() { return api; } };

// ───────────── экраны загрузки / ошибки ─────────────

function showScreen(name) {
    $('screen-loading').hidden = name !== 'loading';
    $('screen-error').hidden = name !== 'error';
    $('app').hidden = name !== 'app';
}

function showError(title, text, canRetry = true) {
    $('error-title').textContent = title;
    $('error-text').textContent = text;
    $('retry-btn').hidden = !canRetry;
    showScreen('error');
}

function describeError(e) {
    if (!navigator.onLine) return ['Нет интернета', 'Проверьте соединение и повторите попытку.'];
    if (e?.message === 'SDK_NOT_LOADED') return ['Не загрузился Supabase SDK', 'Проверьте интернет или блокировщик рекламы и повторите.'];
    return ['Не удалось подключиться', 'Не получилось связаться с Supabase. Проверьте настройки и повторите.'];
}

// ───────────── загрузка данных ─────────────

async function loadAll() {
    const [players, game, adjustments] = await Promise.all([api.loadPlayers(), api.loadGame(), api.loadAdjustments()]);

    return { players, game, adjustments };
}

function applyData(data) {
    const { game } = data;

    state.players = data.players;
    state.adjustments = data.adjustments;
    state.days = game.days;
    state.submissions = game.submissions;
    state.confirmations = game.confirmations;
    state.creditedKeys = new Set(game.completed.map((c) => subKey(c.telegram_id, c.quest_id)));
    state.completed = new Set(game.completed.filter((c) => c.telegram_id === state.me.telegram_id).map((c) => c.quest_id));

    state.dayQuests = new Map();
    for (const row of game.dayQuests) {
        if (!state.dayQuests.has(row.day)) state.dayQuests.set(row.day, []);
        state.dayQuests.get(row.day).push(row.quest_id);
    }
}

async function refresh() {
    const seq = ++refreshSeq;

    try {
        const data = await loadAll();
        if (seq !== refreshSeq) return;

        applyData(data);
        state.stale = false;
    } catch (e) {
        console.warn('Refresh failed', e);
        if (seq !== refreshSeq) return;
        state.stale = true;
    }

    render();
}

function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 300);
}

function startLiveUpdates() {
    unsubscribe = api.subscribe(scheduleRefresh, (status) => {
        state.realtimeDown = ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status);
        render();
    });

    pollTimer = setInterval(() => {
        if (!document.hidden) refresh();
    }, CONFIG.LEADERBOARD_REFRESH_MS);
}

function stopLiveUpdates() {
    clearInterval(pollTimer);
    clearTimeout(refreshTimer);
    unsubscribe?.();
    unsubscribe = null;
}

// ───────────── заявки и подтверждения ─────────────

const DAY_ERRORS = { DAY_NOT_OPEN: 'День уже закрыт или ещё не открыт.' };

async function submitQuest(quest, day) {
    const key = subKey(state.me.telegram_id, quest.id);
    if (state.pending.has(key)) return false;

    const ok = await confirmDialog({
        title: 'Задание выполнено?',
        lines: [
            `${quest.emoji} ${quest.title}`,
            `Награда: +${quest.points} очков`,
            `Очки пойдут в рейтинг после ${CONFIRMS_NEEDED} подтверждений от других игроков.`
        ],
        okText: 'Да, сделал'
    });
    if (!ok) return false;

    state.pending.add(key);
    render(true);

    let success = false;

    try {
        await api.submitQuest(state.me.telegram_id, quest, day);
        success = true;
        haptic.success();
        toast('Отправлено на подтверждение', 'success');
    } catch (e) {
        if (e.code === 'DUPLICATE') toast('Заявка уже отправлена', 'error');
        else if (DAY_ERRORS[e.code]) toast(DAY_ERRORS[e.code], 'error');
        else {
            console.error(e);
            toast('Не удалось отправить. Попробуй ещё раз.', 'error');
        }
        haptic.error();
    } finally {
        state.pending.delete(key);
    }

    await refresh();
    return success;
}

async function confirmSubmission(sub) {
    const key = `c:${subKey(sub.telegram_id, sub.quest_id)}`;
    if (state.pending.has(key)) return false;

    const quest = QUEST_MAP.get(sub.quest_id);
    const owner = state.players.find((p) => p.telegram_id === sub.telegram_id);

    const ok = await confirmDialog({
        title: 'Подтвердить задание?',
        lines: [`${owner?.name ?? 'Игрок'}: ${quest.emoji} ${quest.title}`, 'Подтверждай, только если видел выполнение своими глазами.'],
        okText: 'Подтверждаю'
    });
    if (!ok) return false;

    state.pending.add(key);
    render(true);

    let success = false;

    try {
        await api.confirmQuest(sub.telegram_id, sub.quest_id, state.me.telegram_id);
        success = true;
        haptic.success();
        toast('Подтверждено', 'success');
    } catch (e) {
        if (e.code === 'DUPLICATE') toast('Ты уже подтвердил это задание', 'error');
        else if (DAY_ERRORS[e.code]) toast(DAY_ERRORS[e.code], 'error');
        else {
            console.error(e);
            toast('Не удалось подтвердить. Попробуй ещё раз.', 'error');
        }
        haptic.error();
    } finally {
        state.pending.delete(key);
    }

    await refresh();
    return success;
}

// ───────────── отрисовка ─────────────

function myStats() {
    const sorted = sortPlayers(state.players);
    const index = sorted.findIndex((p) => p.telegram_id === state.me.telegram_id);
    const row = sorted[index];

    return { score: row?.score ?? 0, count: row?.completed_count ?? 0, rank: index >= 0 ? index + 1 : null, total: sorted.length };
}

function renderHeader() {
    const head = $('head');
    const stats = myStats();

    clear(head);

    head.append(
        h(
            'div',
            { class: 'head-row' },
            h('div', { class: 'app-name' }, CONFIG.APP_NAME),
            h('button', { class: 'link', onclick: () => showRules(state.me.telegram_id, true) }, 'Правила')
        )
    );

    if (api.mode === 'demo') head.append(demoBar());

    const banner = !navigator.onLine
        ? 'Нет интернета. Показаны последние данные.'
        : state.stale
          ? 'Не удалось обновить данные.'
          : state.realtimeDown
            ? 'Живое обновление недоступно, обновляю раз в несколько секунд.'
            : null;

    if (banner) {
        head.append(
            h('div', { class: 'banner' }, h('span', null, banner), h('button', { class: 'link', onclick: () => refresh() }, 'Повторить'))
        );
    }

    head.append(
        h(
            'div',
            { class: 'me card' },
            avatar(state.me, 52),
            h(
                'div',
                { class: 'me-main' },
                h('div', { class: 'me-name' }, state.me.name),
                h(
                    'div',
                    { class: 'me-sub' },
                    stats.rank ? `${stats.rank}-е место из ${stats.total}` : 'Нет в рейтинге',
                    ' · ',
                    `${stats.count} ${plural(stats.count, 'задание', 'задания', 'заданий')}`
                )
            ),
            h('div', { class: `me-score${stats.score < 0 ? ' neg' : ''}` }, String(stats.score), h('small', null, 'очков'))
        )
    );
}

function demoBar() {
    const select = h(
        'select',
        { class: 'input demo-select', 'aria-label': 'Демо-игрок', onchange: (e) => switchDemoUser(Number(e.target.value)) },
        api.demoUsers().map((u) => h('option', { value: String(u.telegram_id), selected: u.telegram_id === state.me.telegram_id }, u.name))
    );

    return h(
        'div',
        { class: 'demo-bar' },
        h('span', { class: 'demo-tag' }, 'ДЕМО'),
        select,
        h(
            'button',
            {
                class: 'btn ghost small',
                onclick: async () => {
                    if (await confirmDialog({ title: 'Сбросить демо-данные?', okText: 'Сбросить', danger: true })) {
                        api.reset();
                        await switchDemoUser(api.currentUser().telegram_id);
                    }
                }
            },
            'Сброс'
        )
    );
}

async function switchDemoUser(id) {
    api.switchUser(id);
    state.me = api.currentUser();
    state.isAdmin = DEMO_ADMIN_IDS.includes(id);
    if (state.tab === 'admin' && !state.isAdmin) state.tab = 'today';
    await refresh();
}

const TABS = [
    { id: 'today', icon: '🎯', title: 'Сегодня' },
    { id: 'roulette', icon: '🎰', title: 'Рулетка' },
    { id: 'review', icon: '✅', title: 'Проверка' },
    { id: 'board', icon: '🏆', title: 'Рейтинг' },
    { id: 'admin', icon: '🛠️', title: 'Админка', adminOnly: true }
];

function renderNav() {
    const nav = $('nav');
    const queue = confirmQueue(state).length;
    clear(nav);

    nav.append(
        h(
            'div',
            { class: 'nav-inner' },
            TABS.filter((t) => !t.adminOnly || state.isAdmin).map((t) =>
                h(
                    'button',
                    {
                        class: `nav-btn${t.id === state.tab ? ' active' : ''}`,
                        onclick: () => {
                            if (isSpinning()) return;
                            state.tab = t.id;
                            haptic.select();
                            render(true);
                            window.scrollTo(0, 0);
                        }
                    },
                    h('span', { class: 'nav-icon' }, t.icon),
                    h('span', null, t.id === 'review' && queue > 0 ? `${t.title} (${queue})` : t.title)
                )
            )
        )
    );
}

function render(force = false) {
    if (!state.ready) return;

    const active = document.activeElement;
    if (!force && active && view.contains(active) && /^(INPUT|TEXTAREA)$/.test(active.tagName)) {
        pendingRender = true;
        return;
    }
    if (!force && isSpinning()) return;

    pendingRender = false;
    const scroll = window.scrollY;

    renderHeader();
    renderNav();
    clear(view);

    if (state.tab === 'today') renderToday(view, ctx);
    else if (state.tab === 'roulette') renderRoulette(view, ctx);
    else if (state.tab === 'review') renderReview(view, ctx);
    else if (state.tab === 'board') renderLeaderboard(view, ctx);
    else if (state.tab === 'admin' && state.isAdmin) renderAdmin(view, ctx);

    window.scrollTo(0, scroll);
}

// ───────────── запуск ─────────────

async function boot() {
    if (booting) return;
    booting = true;
    showScreen('loading');
    stopLiveUpdates();

    try {
        initTelegram();

        if (CONFIG.DEV_MODE) {
            api = createDemoApi();
            state.me = api.currentUser();
            state.isAdmin = DEMO_ADMIN_IDS.includes(state.me.telegram_id);
        } else {
            const user = getTelegramUser();

            if (!user) {
                showError('Открой через Telegram', 'Это Mini App. Запусти его из Telegram-бота — в обычном браузере он не работает.', false);
                return;
            }
            if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_KEY) {
                showError('Не настроен Supabase', 'Заполните SUPABASE_URL и SUPABASE_KEY в js/config.js.', false);
                return;
            }

            api = createLiveApi(CONFIG);
            state.me = user;
            state.isAdmin = CONFIG.ADMIN_IDS.map(Number).includes(user.telegram_id);

            try {
                await api.registerPlayer(user);
            } catch (e) {
                console.error('Register failed', e);
                showError('Не удалось зарегистрироваться', 'Ошибка при регистрации игрока. Проверьте соединение и повторите.');
                return;
            }
        }

        applyData(await loadAll());
        state.stale = false;
        state.ready = true;

        showScreen('app');
        render(true);
        startLiveUpdates();
        showRules(state.me.telegram_id);
    } catch (e) {
        console.error('Boot failed', e);
        showError(...describeError(e));
    } finally {
        booting = false;
    }
}

$('retry-btn').addEventListener('click', boot);

// клавиатура: прячем нижнюю панель, пока вводится текст
document.addEventListener('focusin', (e) => {
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) document.body.classList.add('kb');
});
document.addEventListener('focusout', () => {
    document.body.classList.remove('kb');
    if (pendingRender) setTimeout(() => render(), 80);
});

// возвращение в приложение / сеть
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.ready) refresh();
});
window.addEventListener('online', () => state.ready && refresh());
window.addEventListener('offline', () => render());
window.addEventListener('pagehide', stopLiveUpdates);

boot();
