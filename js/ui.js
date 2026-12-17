// Мелкие UI-хелперы. Весь пользовательский текст выводится только через textContent / текстовые узлы.

export function h(tag, props, ...children) {
    const el = document.createElement(tag);

    for (const [key, value] of Object.entries(props ?? {})) {
        if (value === undefined || value === null || value === false) continue;

        if (key === 'class') el.className = value;
        else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
        else if (key === 'dataset') Object.assign(el.dataset, value);
        else if (typeof value === 'boolean' || key === 'value') el[key] = value;
        else el.setAttribute(key, value);
    }

    append(el, children);

    return el;
}

function append(el, children) {
    for (const child of children.flat(Infinity)) {
        if (child === null || child === undefined || child === false) continue;
        el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
}

export function clear(el) {
    el.replaceChildren();
}

export function plural(n, one, few, many) {
    const m10 = Math.abs(n) % 10;
    const m100 = Math.abs(n) % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
}

export function formatPoints(n) {
    return n > 0 ? `+${n}` : String(n);
}

export function formatDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

const AVATAR_COLORS = ['#ff7a1a', '#e0521f', '#c8841a', '#d9663a', '#b8651b', '#e89a3c'];

export function avatar(player, size = 40) {
    const wrap = h('div', { class: 'avatar', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px` });
    const initials = (player.name || '?').trim().slice(0, 1).toUpperCase();
    const color = AVATAR_COLORS[Math.abs(Number(player.telegram_id) || 0) % AVATAR_COLORS.length];

    wrap.style.background = color;
    wrap.textContent = initials;

    if (typeof player.photo_url === 'string' && player.photo_url.startsWith('https://')) {
        const img = new Image();
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('load', () => {
            wrap.textContent = '';
            wrap.append(img);
        });
        img.src = player.photo_url;
    }

    return wrap;
}

export function toast(message, type = 'info') {
    const root = document.getElementById('toasts');
    const el = h('div', { class: `toast ${type}`, role: 'status' }, message);

    root.append(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3000);
}

export function pointsFx(text, negative = false) {
    const el = h('div', { class: `points-fx${negative ? ' neg' : ''}` }, text);

    document.body.append(el);
    setTimeout(() => el.remove(), 1500);
}

export function confirmDialog({ title, lines = [], okText = 'Да', cancelText = 'Отмена', danger = false }) {
    const root = document.getElementById('modal-root');

    return new Promise((resolve) => {
        const close = (result) => {
            document.removeEventListener('keydown', onKey);
            overlay.remove();
            resolve(result);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') close(false);
        };

        const overlay = h(
            'div',
            { class: 'modal-overlay', onclick: (e) => e.target === overlay && close(false) },
            h(
                'div',
                { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
                h('h3', null, title),
                lines.map((line) => h('p', null, line)),
                h(
                    'div',
                    { class: 'modal-actions' },
                    h('button', { class: 'btn ghost', onclick: () => close(false) }, cancelText),
                    h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => close(true) }, okText)
                )
            )
        );

        document.addEventListener('keydown', onKey);
        root.append(overlay);
    });
}
