/**
 * interactions-loop.js: the loop diagram and one-time reveals on the interactions case study
 */

(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    // --- One-time reveals. The finished state is the default in CSS. ---
    if (!still.matches && 'IntersectionObserver' in window) {
        document.querySelectorAll('.ix-reveal').forEach(el => {
            el.classList.add('js-anim');
            const io = new IntersectionObserver(entries => {
                if (!entries[0].isIntersecting) return;
                io.disconnect();
                el.classList.add('ix-in');
            }, { threshold: 0.6 });
            // wait for pictures, so a wipe never starts over a half-loaded one
            Promise.all([...el.querySelectorAll('img')].map(img => img.decode().catch(() => {})))
                .then(() => io.observe(el));
        });
    }

    // --- Loop diagram ---
    const ICON = {
        ask: '<path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 20l1.8-5.1A7.5 7.5 0 1 1 20 11.5z"/>',
        plan: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
        build: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
        test: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 15h9"/>',
        try: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11l5.2 1.2a2 2 0 0 1 1.5 2.3l-.8 4A3 3 0 0 1 15 21h-3a4 4 0 0 1-3.2-1.6L5.5 15a1.5 1.5 0 0 1 2.3-1.9L9 14"/>',
        ship: '<path d="M12 15V4M8 8l4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'
    };
    const STEPS = [
        { id: 'ask', name: 'Ask', who: 'Curriculum team', text: 'They describe the activity they want.' },
        { id: 'plan', name: 'Plan', text: 'Turn the request into a reviewed plan.' },
        { id: 'build', name: 'Build', text: 'Write the activity and a demo lesson.' },
        { id: 'test', name: 'Test', text: 'Play it like a student. Fix what breaks.' },
        { id: 'try', name: 'Try', who: 'Curriculum team', text: 'They try it and send back changes.' },
        { id: 'ship', name: 'Ship', who: 'Developers', text: 'Final fixes, review and release.' }
    ];
    const STAGES = [
        { t: 'By hand', d: 'May 2026', ai: [], h: 'I steer every step', p: 'Calls, paper notes, then prompt after prompt.' },
        { t: 'Skills', d: 'June', ai: ['build'], h: 'AI builds', p: 'The build recipe becomes reusable instructions.' },
        { t: 'Pipeline', d: 'August', ai: ['plan', 'build'], h: 'AI plans too', p: 'Agents work in order. I approve at key points.' },
        { t: 'Agent box', d: 'November', ai: ['plan', 'build', 'test'], h: 'AI tests too', p: 'One request starts it. It runs on its own.' }
    ];

    const $ = id => document.getElementById(id);
    const board = $('lp-board');
    if (!board) return;

    const phone = matchMedia('(max-width: 820px)');
    const track = action => {
        if (typeof trackEvent === 'function') trackEvent('case_study_diagram', { action });
    };
    let stage = 3, L, run = 0, playing = false, sayTimer;

    const mini = ai => {
        const c = 22, r = 16;
        const pt = a => [c + r * Math.cos(a * Math.PI / 180), c - r * Math.sin(a * Math.PI / 180)];
        return `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="16" fill="none" stroke="var(--track)" stroke-width="2"/>` +
            [['plan', 180], ['build', 120], ['test', 60], ['try', 0]].map(([k, a]) => {
                const [x, y] = pt(a), on = ai.includes(k);
                return `<circle cx="${x}" cy="${y}" r="5" fill="var(${on ? '--ai' : '--man'})" stroke="var(${on ? '--ai' : '--man-line'})" stroke-width="2"/>`;
            }).join('') + '</svg>';
    };

    function layout() {
        const w = board.clientWidth, h = board.clientHeight, tall = phone.matches;
        const r = tall ? Math.min(104, w * .3) : 150, cx = tall ? r + 34 : w / 2, cy = tall ? h / 2 : h / 2 + 2;
        const at = a => [cx + r * Math.cos(a * Math.PI / 180), cy - r * Math.sin(a * Math.PI / 180)];
        const ang = tall ? { plan: 90, build: 30, test: -30, try: -90 } : { plan: 180, build: 120, test: 60, try: 0 };
        const P = {};
        for (const k in ang) P[k] = at(ang[k]);
        const reach = Math.min(200, w / 2 - r - 64);
        P.ask = tall ? [cx, 52] : [cx - r - reach, cy];
        P.ship = tall ? [cx, h - 52] : [cx + r + reach, cy];
        const arc = (a, b, big = 0) => `M${P[a]} A${r} ${r} 0 ${big} 1 ${P[b]}`;
        const seg = {
            'ask-plan': `M${P.ask} L${P.plan}`,
            'plan-build': arc('plan', 'build'),
            'build-test': arc('build', 'test'),
            'test-try': arc('test', 'try'),
            'try-plan': arc('try', 'plan'),
            'try-ship': `M${P.try} L${P.ship}`
        };
        return { w, h, r, cx, cy, reach, tall, P, seg };
    }

    function draw() {
        L = layout();
        const { P, seg, cx, cy, r, tall } = L;
        let s = '<svg aria-hidden="true">';
        for (const k in seg) s += `<path id="lp-s-${k}" class="lp-track ${k === 'try-plan' ? 'lp-back' : ''}" d="${seg[k]}"/>`;
        s += '<g id="lp-chevs"></g><g id="lp-comet"></g></svg>';
        // Plan and Try labels tuck in when Ask and Ship sit closer, so the words don't run together
        const side = Math.max(0, 14 - (200 - L.reach) / 2);
        const lab = {
            ask: tall ? [44, -19] : [0, 44], ship: tall ? [44, -19] : [0, 44],
            plan: tall ? [38, -38] : [-side, 44], build: tall ? [36, -19] : [-44, -34],
            test: tall ? [36, -19] : [44, -34], try: tall ? [38, -2] : [side, 44]
        };
        STEPS.forEach(o => {
            const [x, y] = P[o.id], [dx, dy] = lab[o.id];
            const al = tall ? 'left' : ({ ask: 'center', ship: 'center', plan: 'right', build: 'right' }[o.id] || 'left');
            const tx = al === 'center' ? '-50%' : al === 'right' ? '-100%' : '0';
            s += `<button type="button" class="lp-node" id="lp-n-${o.id}" data-k="${o.id}" style="left:${x}px;top:${y}px" aria-label="${o.name}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[o.id]}</svg></button><div class="lp-lbl" id="lp-l-${o.id}" style="left:${x + dx}px;top:${y + dy}px;transform:translateX(${tx});text-align:${al}"><b>${o.name}</b><span></span></div>`;
        });
        // on the narrowest phones the centre text moves left, clear of Build and Test
        const nudge = tall ? Math.max(0, 89 - r * .866) : 0;
        s += `<div class="lp-mid" id="lp-mid" style="left:${cx - nudge}px;top:${cy}px" aria-live="off"><b></b><p></p></div>`;
        s += tall
            ? `<div class="lp-backlbl" style="right:${L.w - cx + 34}px;top:${P.try[1]}px;transform:none;padding:0;text-align:right;line-height:1.3">Changes<br>needed</div>`
            : `<div class="lp-backlbl" style="left:${cx}px;top:${cy + r}px">Changes needed</div>`;
        board.innerHTML = s;

        let c = '';
        for (const k in seg) {
            if (k === 'try-plan' && !tall) continue;
            const p = $('lp-s-' + k), n = p.getTotalLength(), m = n * .5;
            const a = p.getPointAtLength(m - 1), b = p.getPointAtLength(m + 1);
            const d = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
            c += `<path class="lp-chev" d="M-4 -5 L2 0 L-4 5" transform="translate(${b.x} ${b.y}) rotate(${d})"/>`;
        }
        if (!tall) {
            for (const a of [-128, -52]) {
                const q = a * Math.PI / 180;
                c += `<path class="lp-chev" d="M-4 -5 L2 0 L-4 5" transform="translate(${cx + r * Math.cos(q)} ${cy - r * Math.sin(q)}) rotate(${90 - a})"/>`;
            }
        }
        $('lp-chevs').innerHTML = c;
        paint();
        say(STAGES[stage].h, STAGES[stage].p, true);
    }

    function paint() {
        const ai = STAGES[stage].ai;
        STEPS.forEach(o => {
            const on = ai.includes(o.id);
            $('lp-n-' + o.id).classList.toggle('lp-ai', on);
            const l = $('lp-l-' + o.id);
            l.classList.toggle('lp-ai', on);
            l.querySelector('span').textContent = o.who || (on ? 'AI agent' : 'Me');
        });
        document.querySelectorAll('.lp-stage').forEach((b, i) => b.setAttribute('aria-pressed', i === stage));
    }

    function say(h, p, now) {
        const m = $('lp-mid');
        const set = () => {
            m.querySelector('b').textContent = h;
            m.querySelector('p').textContent = p;
            m.style.opacity = 1;
        };
        clearTimeout(sayTimer);
        if (now || still.matches) return set();
        m.style.opacity = 0;
        sayTimer = setTimeout(set, 200);
    }

    function focus(k) {
        STEPS.forEach(o => $('lp-n-' + o.id).classList.toggle('lp-on', o.id === k));
    }

    const setStage = (i, now) => {
        stage = i;
        paint();
        focus();
        say(STAGES[i].h, STAGES[i].p, now);
    };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    function travel(key, ms, id) {
        return new Promise(done => {
            const p = $('lp-s-' + key), n = p.getTotalLength(), g = $('lp-comet'), t0 = performance.now();
            (function f(t) {
                if (id !== run) {
                    g.innerHTML = '';
                    return done();
                }
                const q = Math.min(1, (t - t0) / ms), e = ease(q);
                let c = '';
                for (let i = 0; i < 9; i++) {
                    const u = e * n - i * 5;
                    if (u < 0) break;
                    const a = p.getPointAtLength(u);
                    c += `<circle class="lp-dot" cx="${a.x}" cy="${a.y}" r="${5 - i * .45}" opacity="${1 - i / 9}"/>`;
                }
                g.innerHTML = c;
                q < 1 ? requestAnimationFrame(f) : (g.innerHTML = '', done());
            })(t0);
        });
    }

    async function play() {
        const id = ++run;
        if (still.matches) {
            setStage(3, true);
            return;
        }
        playing = true;
        const go = async (via, ms) => {
            focus();
            await travel(via, ms, id);
            return id === run;
        };
        const stop = async k => {
            const o = STEPS.find(x => x.id === k);
            focus(k);
            say(o.name, o.text);
            await wait(1100);
            return id === run;
        };
        for (let i = 0; i < 4; i++) {
            setStage(i);
            await wait(1300);
            if (id !== run) return;
        }
        if (!await stop('ask')) return;
        for (const [via, k] of [['ask-plan', 'plan'], ['plan-build', 'build'], ['build-test', 'test'], ['test-try', 'try']]) {
            if (!await go(via, 480) || !await stop(k)) return;
        }
        say('Changes needed?', 'Round again, as often as it takes.');
        for (const [via, k] of [['try-plan', 'plan'], ['plan-build', 'build'], ['build-test', 'test'], ['test-try', 'try']]) {
            if (!await go(via, via === 'try-plan' ? 850 : 420)) return;
            focus(k);
            await wait(100);
            if (id !== run) return;
        }
        if (!await go('try-ship', 480) || !await stop('ship')) return;
        playing = false;
        setStage(3);
    }

    // shown first: draw() needs the board's size
    $('lp').hidden = false;
    $('lp-stages').innerHTML = STAGES.map((s, i) => `<button type="button" class="lp-stage" data-i="${i}">${mini(s.ai)}<div><b>${s.t}</b><span>${s.d}</span></div></button>`).join('');

    // plays once, unless the reader has already taken over
    const autoplay = new IntersectionObserver(entries => {
        if (!entries[0].isIntersecting) return;
        autoplay.disconnect();
        play();
    }, { threshold: .4 });

    const takeOver = () => {
        autoplay.disconnect();
        run++;
        playing = false;
        $('lp-comet').innerHTML = '';
    };

    board.addEventListener('click', e => {
        const b = e.target.closest('.lp-node');
        if (!b) return;
        takeOver();
        const o = STEPS.find(x => x.id === b.dataset.k);
        focus(o.id);
        say(o.name, o.text);
        track('step');
    });
    $('lp-stages').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        takeOver();
        setStage(+b.dataset.i);
        track('stage');
    });
    $('lp-replay').addEventListener('click', () => {
        takeOver();
        play();
        track('replay');
    });

    let lastW = 0, lastTall;
    addEventListener('resize', () => {
        if (board.clientWidth === lastW && phone.matches === lastTall) return;
        lastW = board.clientWidth;
        lastTall = phone.matches;
        run++;
        // a resize mid-play skips to the finished picture
        if (playing) stage = 3;
        playing = false;
        draw();
    });
    lastW = board.clientWidth;
    lastTall = phone.matches;
    draw();
    autoplay.observe(board);
})();
