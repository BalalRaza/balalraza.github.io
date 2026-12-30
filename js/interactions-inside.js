/**
 * interactions-inside.js: the mock request, the agents map and the agent box
 */

(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.querySelector('.ix-inside');
    if (!root) return;

    const tried = new Set();
    const track = part => {
        if (tried.has(part) || typeof trackEvent !== 'function') return;
        tried.add(part);
        trackEvent('case_study_inside', { part });
    };

    root.querySelectorAll('button').forEach(button => {
        button.disabled = false;
        button.hidden = false;
    });
    root.querySelectorAll('.ix-text [hidden], .ix-bx-foot').forEach(el => { el.hidden = false; });

    // scrolls only when part of the result is out of view
    const bring = (first, last) => {
        const top = first.getBoundingClientRect().top - 12;
        const bottom = last.getBoundingClientRect().bottom + 12 - innerHeight;
        if (top >= 0 && bottom <= 0) return;
        scrollBy({ top: top < 0 ? top : Math.min(top, bottom), behavior: still ? 'instant' : 'smooth' });
    };

    // --- 1. One request ---
    const tracker = root.querySelector('.ix-tk');
    const panels = tracker.querySelectorAll('.ix-panel');
    const rail = root.querySelectorAll('.ix-rail button');
    const pill = tracker.querySelector('.ix-pill');
    const panel = name => tracker.querySelector(`[data-panel="${name}"]`);

    const STEPS = ['Intake', 'Spec', 'Reviews', 'Plan', 'Build', 'Demo lesson', 'Play and fix', 'Student check', 'Shared code check', 'Commit', 'Lessons learned', 'Pull request'];
    const STATUS = { ask: 'Draft', build: 'Building', try: 'Ready to try', fix: 'Fixing', check: 'Ready to check', ship: 'Signed off' };
    let round = 1;
    let open = [1, 2, 3];
    let timer;

    const label = (name, text) => { panel(name).querySelector('.ix-next').textContent = text; };
    const status = (text, busy) => {
        pill.textContent = text;
        pill.classList.toggle('ix-ai', !!busy);
    };

    function show(name) {
        clearTimeout(timer);
        panels.forEach(p => p.classList.toggle('ix-on', p.dataset.panel === name));
        const stop = name === 'check' ? 'try' : name;
        rail.forEach(b => b.dataset.go === stop ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
        status(STATUS[name], name === 'build' || name === 'fix');
        tracker.querySelectorAll('.ix-round').forEach(r => { r.textContent = round; });
        ['fix', 'check'].forEach(p => panel(p).querySelectorAll('[data-point]').forEach(li => {
            li.hidden = !open.includes(+li.dataset.point);
        }));
    }

    function build() {
        const segments = panel('build').querySelectorAll('.ix-segments i');
        const now = panel('build').querySelector('.ix-step-now');
        const step = n => {
            segments.forEach((s, i) => s.classList.toggle('ix-todo', i >= n));
            now.textContent = n === 12 ? 'All 12 steps done. A pull request is open.' : `Step ${n + 1} of 12: ${STEPS[n]}`;
            label('build', n === 12 ? 'Try the build' : 'Skip ahead');
            if (n === 12) status(STATUS.try);
            else timer = setTimeout(() => step(n + 1), 450);
        };
        step(still ? 12 : 0);
    }

    function fix() {
        const ticks = open.map(n => panel('fix').querySelector(`[data-point="${n}"] .ix-tick`));
        const step = n => {
            ticks.forEach((t, i) => t.classList.toggle('ix-wait', i >= n));
            label('fix', n === ticks.length ? 'Check the fixes' : 'Skip ahead');
            if (n === ticks.length) status(STATUS.check);
            else timer = setTimeout(() => step(n + 1), 700);
        };
        step(still ? ticks.length : 0);
    }

    const verdicts = () => open.map(n => panel('check').querySelector(`[data-point="${n}"]`));
    const notFixed = () => verdicts().filter(li => li.dataset.fixed === 'no').map(li => +li.dataset.point);

    function mark(li, fixed) {
        li.dataset.fixed = fixed;
        li.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.fixed === fixed));
        label('check', notFixed().length ? `Send round ${round + 1}` : 'Sign off');
    }

    function go(name) {
        if (name === 'after-check') {
            open = notFixed();
            if (open.length) round += 1;
            name = open.length ? 'fix' : 'ship';
        } else if (name !== 'check') {
            round = 1;
            open = [1, 2, 3];
        }
        show(name);
        if (name === 'build') build();
        if (name === 'fix') fix();
        // round 1 leaves one point open, to show the loop
        if (name === 'check') verdicts().forEach((li, i) => mark(li, round === 1 && i === 2 ? 'no' : 'yes'));
    }

    const inView = first => bring(first, tracker.querySelector('.ix-on .ix-next'));

    tracker.addEventListener('click', e => {
        const verdict = e.target.closest('.ix-verdict button');
        if (verdict) mark(verdict.closest('li'), verdict.dataset.fixed);
        const next = e.target.closest('.ix-next');
        // the second click of a double-click must not skip a stage
        if (!next || e.detail > 1) return;
        go(next.dataset.go);
        const title = tracker.querySelector('.ix-on h3');
        title.focus({ preventScroll: true });
        inView(title);
        track('request');
    });
    rail.forEach(b => b.addEventListener('click', () => {
        go(b.dataset.go);
        inView(b);
        track('request');
    }));
    const name = document.getElementById('ix-name');
    name.addEventListener('input', () => {
        tracker.querySelector('.ix-tk-name').textContent = name.value.trim() || 'Untitled';
    });
    const add = document.getElementById('ix-add');
    add.addEventListener('click', () => {
        add.insertAdjacentHTML('beforebegin', '<span>notes.pdf</span>');
        add.remove();
        panel('ask').querySelector('.ix-next').focus();
    });
    tracker.classList.add('ix-stepped');
    go('ask');

    // --- 2. The agents ---
    const cards = root.querySelector('.ix-cards');
    const chips = root.querySelectorAll('.ix-chip');
    const pick = agent => {
        cards.querySelectorAll('li').forEach(li => li.classList.toggle('ix-on', li.dataset.card === agent));
        chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.agent === agent));
    };
    chips.forEach(c => c.addEventListener('click', () => {
        pick(c.dataset.agent);
        track('agents');
    }));
    cards.classList.add('ix-picking');
    pick('arch');

    // --- 3. The agent box ---
    const box = root.querySelector('.ix-bx');
    const say = root.querySelector('.ix-bx-say');
    const button = document.getElementById('ix-bx-go');
    const power = box.querySelector('.ix-bx-one .ix-power');
    const SCENES = [
        ['off', 'Box 1 stopped in the middle of two jobs.', 1400],
        ['queued', 'Its jobs go back to the queue.', 1600],
        ['resumed', 'Box 2 picks them up from the last save.', 1600],
        ['done', 'Both jobs carry on. Nothing started from zero.', 0]
    ];
    const set = (state, text) => {
        box.dataset.state = state;
        say.textContent = text;
        power.textContent = state === 'on' ? 'On' : 'Off';
        button.textContent = state === 'done' ? 'Start again' : 'Switch off box 1';
        // not "disabled", so the keyboard keeps its place
        button.setAttribute('aria-disabled', state !== 'on' && state !== 'done');
    };
    const play = i => {
        const [state, text, ms] = SCENES[i];
        set(state, text);
        if (ms) setTimeout(() => play(i + 1), ms);
    };
    button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') === 'true') return;
        if (box.dataset.state === 'done') return set('on', 'Box 1 has two jobs running. What if it stops?');
        play(still ? SCENES.length - 1 : 0);
        bring(say, box.querySelector('.ix-bx-two'));
        track('box');
    });
})();
