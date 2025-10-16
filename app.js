
const SID4 = '3583';

const store = createStore(`focustasks_${SID4}`);

function createStore(storageKey) {
    // tasks is enclosed in the closure and not exposed globally, preventing accidental external mutation
    let tasks = [];

    // hydrate from localStorage if present
    try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) tasks = parsed;
        }
    } catch (e) {

        tasks = [];
    }

    const persist = () => localStorage.setItem(storageKey, JSON.stringify(tasks));

    return {
        add(item) {
            tasks = tasks.concat([item]);
            persist();
            return deepClone(tasks);
        },
        toggle(id) {
            tasks = tasks.map(t => t.id === id ? Object.assign({}, t, { done: !t.done }) : t);
            persist();
            return deepClone(tasks);
        },
        remove(id) {
            tasks = tasks.filter(t => t.id !== id);
            persist();
            return deepClone(tasks);
        },
        list() {
            return deepClone(tasks);
        }
    };
}

function deepClone(v) {
    return JSON.parse(JSON.stringify(v));
}

// Utility: create unique id
function makeId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// Escaping to avoid XSS when inserting user-supplied titles into DOM
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// summarize: pure function computing analytics from tasks array
function summarize(tasks) {
    const active = tasks.filter(t => !t.done).length;
    const done = tasks.filter(t => t.done).length;
    const total = active + done;
    const pct = total === 0 ? 0 : Math.round((done / total) * 1000) / 10;
    return { active, done, pct };
}

// ---- UI wiring ----
const titleEl = document.getElementById('app-title');
titleEl.textContent = `FocusTasks ${SID4}`;

const analyticsEl = document.getElementById('analytics');
const activeList = document.getElementById('active-list');
const doneList = document.getElementById('done-list');
const form = document.getElementById('add-form');
const input = document.getElementById('task-input');
const errorEl = document.getElementById('error');

function render() {
    const items = store.list();
    // clear lists
    activeList.innerHTML = '';
    doneList.innerHTML = '';

    items.forEach(item => {
        const li = document.createElement('li');
        const left = document.createElement('div');
        left.className = 'task-left';

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.dataset.id = item.id;
        chk.checked = !!item.done;
        chk.setAttribute('aria-label', item.title + (item.done ? ' done' : ' active'));

        const span = document.createElement('div');
        span.className = 'task-title';
        // Insert escaped text as textContent to avoid innerHTML reliance
        span.textContent = item.title;

        left.appendChild(chk);
        left.appendChild(span);

    const del = document.createElement('button');
    del.className = 'small-btn delete-btn';
    // use a plain Unicode cross and an aria-label for accessibility; textContent is safe here
    del.textContent = '✖';
    del.setAttribute('aria-label', 'Delete');
        del.dataset.id = item.id;
        del.dataset.action = 'delete';

        li.appendChild(left);
        li.appendChild(del);

        if (item.done) doneList.appendChild(li);
        else activeList.appendChild(li);
    });

    // update analytics
    const stats = summarize(items);
    analyticsEl.textContent = `Active: ${stats.active} · Done: ${stats.done} · Done %: ${stats.pct.toFixed(1)}%`;
}

// Validate title (non-empty, not whitespace only)
function validateTitle(t) {
    return t && t.trim().length > 0;
}

// Single delegated listener for lists (handles toggle via checkbox change and delete via button click)
document.getElementById('lists').addEventListener('click', function (ev) {
    const btn = ev.target.closest('button[data-action]');
    if (btn && btn.dataset.action === 'delete') {
        const id = btn.dataset.id;
        store.remove(id);
        render();
    }
});

// Delegated change listener for checkbox toggles
document.getElementById('lists').addEventListener('change', function (ev) {
    const chk = ev.target.closest('input[type="checkbox"][data-id]');
    if (chk) {
        const id = chk.dataset.id;
        store.toggle(id);
        render();
    }
});

// Add form handling - using form submit so Enter works
form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    const title = input.value;
    if (!validateTitle(title)) {
        errorEl.hidden = false;
        errorEl.textContent = 'Please enter a non-empty task title.';
        input.focus();
        return;
    }

    // Create safe title (we store raw but always escape when rendering; here we store trimmed value)
    const item = { id: makeId(), title: title.trim(), done: false };
    store.add(item);
    input.value = '';
    errorEl.hidden = true;
    render();
    input.focus();
});

// Initial render
render();

/*
Micro-explanations:
1) Closure store testability/mutation: The tasks array is declared inside createStore and only mutated by the returned API. This prevents accidental external mutation (no global "tasks"), making unit testing easier because the store's behaviour is controlled by inputs/outputs and can be re-created per test.

2) Escaping explanation: The escaping occurs by setting textContent on elements (see span.textContent = item.title). This ensures user input is never interpreted as HTML in the client. Note: this client-side escaping is sufficient for XSS prevention in this single-user client app, but server-rendered or multi-user contexts require server-side escaping and a strict CSP to prevent payloads from reaching clients.
*/
