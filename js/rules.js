import { h } from './ui.js';
import { haptic } from './telegram.js';
import { CONFIRMS_NEEDED, DAYS_TOTAL, PENALTY, QUESTS_PER_DAY } from './game.js';

const storageKey = (telegramId) => `bukovel_rules_accepted_v1_${telegramId}`;

function accepted(telegramId) {
    try {
        return localStorage.getItem(storageKey(telegramId)) === '1';
    } catch (e) {
        return false;
    }
}

function remember(telegramId) {
    try {
        localStorage.setItem(storageKey(telegramId), '1');
    } catch (e) {
        /* хранилище недоступно: экран просто покажется снова */
    }
}

// Показывает правила при первом входе игрока. Повторно открывается кнопкой «Правила» (force = true).
export function showRules(telegramId, force = false) {
    if (!force && accepted(telegramId)) return;
    if (document.getElementById('rules-screen')) return;

    const close = () => {
        remember(telegramId);
        haptic.success();
        document.getElementById('rules-screen')?.remove();
        document.body.classList.remove('rules-open');
    };

    const rule = (emoji, text) => h('li', null, h('span', { class: 'rules-emoji' }, emoji), h('span', null, text));

    const screen = h(
        'div',
        { id: 'rules-screen', class: 'rules-screen' },
        h(
            'div',
            { class: 'rules-body' },
            h('div', { class: 'rules-logo' }, '🏔️🔥'),
            h('h1', null, 'BUKOVEL: NO BRAKES'),
            h('p', { class: 'rules-lead' }, `Ты попал на ${DAYS_TOTAL} дня полной дичи. Тормоза остались нахер в отеле.`),
            h(
                'ul',
                { class: 'rules-list' },
                rule('📋', `Каждый день админ вываливает ${QUESTS_PER_DAY} заданий. Делаешь все, а забил, так получи штраф −${PENALTY} за каждое проёбанное.`),
                rule('🤝', `Сделал? Жми «Сделал». Ещё ${CONFIRMS_NEEDED} игрока должны подтвердить, что ты не пиздишь. Нет подтверждений, нет очков.`),
                rule('🎰', 'Рулетка кидает самую ебанутую дичь. Это бонус, но стыдно будет по-настоящему.'),
                rule('🏆', 'Рейтинг видят все. Последнее место получает уважение и насмешки от всей компании.'),
                rule('👑', 'Админ всегда прав. Спорить бесполезно, он может всё, и ему похуй.')
            ),
            h('p', { class: 'rules-lead' }, 'Жми «Принял, понял» и не ной, блядь.')
        ),
        h('button', { class: 'btn primary big rules-btn', onclick: close }, 'Принял, понял')
    );

    document.body.classList.add('rules-open');
    document.body.append(screen);
}
