import { CONFIG } from './config.js';
import { initTelegram, getTelegramUser, haptic } from './telegram.js';
import { createLiveApi } from './supabase.js';
import { createDemoApi, DEMO_ADMIN_IDS } from './demo.js';
import { h, clear, avatar, toast, pointsFx, confirmDialog, plural } from './ui.js';
import { renderQuests } from './quest-list.js';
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
    adjustments: [],
    pending: new Set(),
    tab: 'quests',
    filters: { cat: 'all', status: 'all' },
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

const ctx = { state, render, refresh, complete: completeQuest, get api() { return api; } };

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
    const [players, completed, adjustments] = await Promise.all([
        api.loadPlayers(),
        api.loadCompleted(state.me.telegram_id),
        api.loadAdjustments()
    ]);

    return { players, completed, adjustments };
}

async function refresh() {
    const seq = ++refreshSeq;

    try {
        const data = await loadAll();
        if (seq !== refreshSeq) return;

        state.players = data.players;
        state.completed = new Set(data.completed);
        state.adjustments = data.adjustments;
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

// ───────────── выполнение задания ─────────────

async function completeQuest(quest) {
    if (state.completed.has(quest.id) || state.pending.has(quest.id)) return false;

    state.pending.add(quest.id);

    const ok = await confirmDialog({
        title: 'Задание выполнено?',
        lines: [`${quest.emoji} ${quest.title}`, `Награда: +${quest.points} очков`, 'Игра на доверии, не жульничай 😉'],
        okText: 'Да, выполнено'
    });

    if (!ok) {
        state.pending.delete(quest.id);
        return false;
    }

    render(true);

    let success = false;

    try {
        await api.completeQuest(state.me.telegram_id, quest);
        state.completed.add(quest.id);
        success = true;
        haptic.success();
        pointsFx(`+${quest.points}`);
    } catch (e) {
        if (e.code === 'DUPLICATE') {
            state.completed.add(quest.id);
            toast('Это задание уже выполнено', 'error');
        } else {
            console.error(e);
            toast('Не удалось записать выполнение. Попробуй ещё раз.', 'error');
        }
        haptic.error();
    } finally {
        state.pending.delete(quest.id);
    }

    render(true);
    if (success) await refresh();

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

    head.append(h('div', { class: 'app-name' }, CONFIG.APP_NAME));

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
    if (state.tab === 'admin' && !state.isAdmin) state.tab = 'quests';
    await refresh();
}

const TABS = [
    { id: 'quests', icon: '🎯', title: 'Задания' },
    { id: 'roulette', icon: '🎰', title: 'Рулетка' },
    { id: 'board', icon: '🏆', title: 'Рейтинг' },
    { id: 'admin', icon: '🛠️', title: 'Админка', adminOnly: true }
];

function renderNav() {
    const nav = $('nav');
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
                    h('span', null, t.title)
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

    if (state.tab === 'quests') renderQuests(view, ctx);
    else if (state.tab === 'roulette') renderRoulette(view, ctx);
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

        const data = await loadAll();
        state.players = data.players;
        state.completed = new Set(data.completed);
        state.adjustments = data.adjustments;
        state.stale = false;
        state.ready = true;

        showScreen('app');
        render(true);
        startLiveUpdates();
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
