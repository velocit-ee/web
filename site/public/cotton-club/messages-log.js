// Cotton Club messages log (prompt 3)
// Stores contact form messages in this browser's localStorage and lists them on the Contact page.
// There is no server: other visitors cannot see these messages.
(function () {
    const KEY = 'cottonClubMessages';
    const MAX_MESSAGES = 100;
    const MAX_LENGTH = 1000;
    const form = document.getElementById('contactForm');
    const list = document.getElementById('messageLog');
    const empty = document.getElementById('messageLogEmpty');
    const clear = document.getElementById('clearLog');
    if (!form || !list) return;

    function load() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY) || '[]');
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    function save(messages) {
        localStorage.setItem(KEY, JSON.stringify(messages.slice(-MAX_MESSAGES)));
    }

    function maskEmail(email) {
        const [user, domain] = String(email).split('@');
        if (!domain) return '***';
        return user.slice(0, 1) + '***@' + domain;
    }

    function stamp(iso) {
        const d = new Date(iso);
        const pad = (n) => String(n).padStart(2, '0');
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    // Built with textContent only, so a message can never inject HTML or scripts.
    function render() {
        const messages = load();
        list.textContent = '';
        messages.slice().reverse().forEach((m) => {
            const li = document.createElement('li');
            const meta = document.createElement('div');
            meta.className = 'message-log-meta';
            meta.textContent = '[' + stamp(m.time) + '] ' + m.name + ' <' + maskEmail(m.email) + '>';
            const body = document.createElement('p');
            body.className = 'message-log-body';
            body.textContent = m.message;
            li.append(meta, body);
            list.appendChild(li);
        });
        empty.hidden = messages.length > 0;
        clear.hidden = messages.length === 0;
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }
        const button = form.querySelector('.btn-submit');
        const entry = {
            time: new Date().toISOString(),
            name: form.name.value.trim().slice(0, 80),
            email: form.email.value.trim().slice(0, 120),
            message: form.message.value.trim().slice(0, MAX_LENGTH)
        };
        const messages = load();
        messages.push(entry);
        save(messages);
        render();
        form.reset();
        button.textContent = 'Saved to log';
        setTimeout(() => { button.textContent = 'Send message'; }, 2500);
    });

    clear.addEventListener('click', function () {
        if (confirm('Delete all messages saved in this browser?')) {
            localStorage.removeItem(KEY);
            render();
        }
    });

    render();
})();
