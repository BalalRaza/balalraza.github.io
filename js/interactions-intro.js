/**
 * interactions-intro.js: the three small activities that show what an interaction is
 */

(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tried = new Set();
    const track = activity => {
        if (tried.has(activity) || typeof trackEvent !== 'function') return;
        tried.add(activity);
        trackEvent('case_study_try', { activity });
    };

    // Each activity returns its autoplay: the "before" picture, timed steps, and the finished picture.
    // The visitor can take over at any step and carries on from what is on screen.

    function punch(act) {
        const paper = act.querySelector('.ix-play');
        const svg = act.querySelector('.ix-sheet-hit');
        const button = act.querySelector('.ix-try');
        const say = act.querySelector('.ix-say');
        const rightHole = act.querySelector('.ix-hole-r');
        const leftHole = act.querySelector('.ix-hole-l');
        const spots = [[178, 62], [162, 126], [186, 100]];
        let turn = 0, punched = false;

        const showHoles = visible => {
            rightHole.style.display = leftHole.style.display = visible ? '' : 'none';
        };
        const fold = () => {
            paper.classList.add('ix-folded');
            showHoles(false);
            button.textContent = 'Punch a hole';
            say.textContent = 'Folded in half. Tap the paper.';
        };
        const open = () => {
            paper.classList.remove('ix-folded');
            button.textContent = 'Fold it again';
            say.textContent = 'One punch, two matching holes.';
            punched = false;
        };
        // the sheet is 140 wide on each side of the fold at x = 140, so the second hole mirrors the first
        const punchAt = (x, y) => {
            punched = true;
            rightHole.setAttribute('cx', x);
            leftHole.setAttribute('cx', 280 - x);
            rightHole.setAttribute('cy', y);
            leftHole.setAttribute('cy', y);
            showHoles(true);
            say.textContent = 'Now open it.';
        };
        const tryPunch = (x, y) => {
            punchAt(x, y);
            track('punch');
            setTimeout(open, still ? 0 : 700);
        };

        button.addEventListener('click', () => {
            if (punched) return;
            if (paper.classList.contains('ix-folded')) {
                tryPunch(...spots[turn++ % spots.length]);
            } else {
                fold();
                track('punch');
            }
        });
        svg.addEventListener('click', e => {
            if (punched || !paper.classList.contains('ix-folded')) return;
            const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
            if (p.x < 140 || p.x > 210 || p.y < 25 || p.y > 165) return;
            // keep the whole hole on the paper
            tryPunch(Math.min(198, Math.max(152, p.x)), Math.min(153, Math.max(37, p.y)));
        });

        return {
            before: fold,
            steps: [[900, () => punchAt(176, 78)], [800, open]],
            end: () => {
                punchAt(176, 78);
                open();
            },
            // taken over just after the punch: still open the sheet
            settle: () => {
                if (punched) setTimeout(open, 300);
            }
        };
    }

    function dots(act) {
        const all = act.querySelectorAll('.ix-dot');
        const button = act.querySelector('.ix-try');
        const say = act.querySelector('.ix-say');
        let size = 4;

        const draw = n => {
            size = n;
            all.forEach(dot => {
                const layer = +dot.dataset.k;
                dot.classList.toggle('on', layer <= n);
                dot.classList.toggle('new', n > 1 && layer === n);
            });
            say.textContent = n === 1 ? 'Start with 1 dot.' : `${(n - 1) ** 2} + ${2 * n - 1} = ${n * n}, a ${n} × ${n} square.`;
            button.textContent = n === 6 ? 'Start again' : `Add ${2 * n + 1} more`;
        };

        button.addEventListener('click', () => {
            draw(size === 6 ? 1 : size + 1);
            track('dots');
        });

        return {
            before: () => draw(1),
            steps: [[700, () => draw(2)], [700, () => draw(3)], [700, () => draw(4)]],
            end: () => draw(4)
        };
    }

    function ruler(act) {
        const board = act.querySelector('.ix-play');
        const slider = act.querySelector('.ix-slide');
        const button = act.querySelector('.ix-try');
        const say = act.querySelector('.ix-say');
        const pencil = act.querySelector('.ix-pencil');
        const line = act.querySelector('.ix-line');
        // lengths in millimetres; the drawing has 24 units to a millimetre, starting with 3 cm at x = 20
        const lengths = [34, 37, 32, 39];
        let turn = 0;

        const read = () => {
            const mm = Math.round(slider.value * 10);
            const x = 20 + (mm - 30) * 24;
            const length = lengths[turn];
            const cm = (mm / 10).toFixed(1);
            line.setAttribute('x1', x);
            line.setAttribute('x2', x);
            board.classList.toggle('ix-hit', mm === length);
            slider.setAttribute('aria-valuetext', `${mm / 10} centimetres`);
            if (mm === length) say.textContent = `Yes, it is ${mm / 10} cm long.`;
            else if (mm === 30) say.textContent = 'Slide to the tip of the pencil.';
            else if (mm < length) say.textContent = `${cm} cm. A bit more.`;
            else say.textContent = `${cm} cm. Too far.`;
        };
        const set = value => {
            slider.value = value;
            read();
        };

        slider.addEventListener('input', () => {
            read();
            track('ruler');
        });
        button.addEventListener('click', () => {
            turn = (turn + 1) % lengths.length;
            pencil.style.transform = `translateX(${(lengths[turn] - 34) * 24}px)`;
            set(3);
            track('ruler');
        });

        return {
            before: () => set(3),
            steps: [[700, () => set(3.1)], [260, () => set(3.2)], [260, () => set(3.3)], [260, () => set(3.4)]],
            end: () => set(3.4)
        };
    }

    // --- Autoplay: one card at a time, first to last among those in view ---
    const jobs = [];
    let current = null;
    let timer;

    function playNext() {
        current = jobs.find(job => job.seen && !job.done) || null;
        if (current) play(current, 0);
    }

    function play(job, i) {
        if (i === job.steps.length) {
            // a short pause on the finished picture before the next one starts
            timer = setTimeout(() => finish(job), 500);
            return;
        }
        const [ms, run] = job.steps[i];
        timer = setTimeout(() => {
            run();
            play(job, i + 1);
        }, ms);
    }

    function finish(job) {
        if (job.done) return;
        job.done = true;
        job.say.setAttribute('aria-live', 'polite');
        if (job === current) {
            clearTimeout(timer);
            playNext();
        }
    }

    const activities = { punch, dots, ruler };

    document.querySelectorAll('.ix-act').forEach(act => {
        const job = activities[act.dataset.act](act);
        const button = act.querySelector('.ix-try');
        const slider = act.querySelector('.ix-slide');
        button.hidden = false;
        if (slider) slider.disabled = false;
        if (still || !('IntersectionObserver' in window)) return;

        job.screen = act.querySelector('.ix-screen');
        job.say = act.querySelector('.ix-say');
        // screen readers shouldn't hear every autoplay step
        job.say.setAttribute('aria-live', 'off');
        job.before();
        jobs.push(job);

        const takeOver = () => {
            if (job.done) return;
            if (job.settle) job.settle();
            finish(job);
        };
        // capture, so autoplay has stopped before the activity handles the same event
        job.screen.addEventListener('click', e => {
            if (e.target.closest('.ix-try, .ix-sheet-hit')) takeOver();
        }, true);
        job.screen.addEventListener('input', takeOver, true);
        // a finger on the slider may only be scrolling, so touch waits for the input event
        if (slider) slider.addEventListener('pointerdown', e => {
            if (e.pointerType !== 'touch') takeOver();
        });
    });

    if (!jobs.length) return;
    const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const job = jobs.find(j => j.screen === entry.target);
            job.seen = entry.intersectionRatio >= (job.seen ? .2 : .55);
        });
        if (current && !current.seen) {
            // scrolled past: finish it now, so the card in view doesn't wait
            current.end();
            finish(current);
        } else if (!current) {
            playNext();
        }
    }, { threshold: [.2, .55] });
    jobs.forEach(job => io.observe(job.screen));
})();
