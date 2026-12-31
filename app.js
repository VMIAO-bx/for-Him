(() => {
    const NAME = "I Like You";
    const NEW_YEAR = new Date("2027-01-01T00:00:00+08:00").getTime();
    const canvas = document.getElementById("sky");
    const ctx = canvas.getContext("2d");
    const bgm = document.getElementById("bgm");
    const intro = document.getElementById("intro");
    const wait = document.getElementById("wait");
    const hud = document.getElementById("hud");
    const countOverlay = document.getElementById("countOverlay");
    const countNum = document.getElementById("countNum");
    const finaleCopy = document.getElementById("finaleCopy");
    const chargeEl = document.getElementById("charge");
    const chargeFill = chargeEl.querySelector("i");
    const musicBtn = document.getElementById("musicBtn");
    const toMidnight = document.getElementById("toMidnight");
    const miniClock = document.getElementById("miniClock");
    const waitClock = document.getElementById("waitClock");

    const state = {
        w: 0,
        h: 0,
        dpr: 1,
        started: false,
        playable: false,
        muted: false,
        finaleRunning: false,
        finaleDone: false,
        midnightArmed: true,
        stars: [],
        rockets: [],
        particles: [],
        flashes: [],
        pointer: null,
        audioCtx: null,
        lastTs: 0
    };

    const palettes = [
        [42, 48, 18],
        [18, 28, 200],
        [330, 340, 48],
        [190, 210, 190],
        [8, 24, 12]
    ];

    function resize() {
        state.dpr = Math.min(window.devicePixelRatio || 1, 2);
        state.w = window.innerWidth;
        state.h = window.innerHeight;
        canvas.width = Math.floor(state.w * state.dpr);
        canvas.height = Math.floor(state.h * state.dpr);
        canvas.style.width = state.w + "px";
        canvas.style.height = state.h + "px";
        ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        makeStars();
    }

    function makeStars() {
        const count = Math.floor((state.w * state.h) / 3800);
        state.stars = Array.from({ length: count }, () => ({
            x: Math.random() * state.w,
            y: Math.random() * state.h * 0.78,
            r: Math.random() * 1.3 + 0.2,
            a: Math.random() * 0.7 + 0.2,
            tw: Math.random() * Math.PI * 2,
            s: 0.6 + Math.random() * 1.4
        }));
    }

    function rand(a, b) {
        return a + Math.random() * (b - a);
    }

    function pick(arr) {
        return arr[(Math.random() * arr.length) | 0];
    }

    function formatRemain(ms) {
        const t = Math.max(0, Math.floor(ms / 1000));
        const h = String(Math.floor(t / 3600)).padStart(2, "0");
        const m = String(Math.floor((t % 3600) / 60)).padStart(2, "0");
        const s = String(t % 60).padStart(2, "0");
        return `${h}:${m}:${s}`;
    }

    function remain() {
        return NEW_YEAR - Date.now();
    }

    function ensureAudio() {
        if (!state.audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) state.audioCtx = new AC();
        }
        if (state.audioCtx && state.audioCtx.state === "suspended") {
            state.audioCtx.resume();
        }
    }

    async function playBgm() {
        try {
            bgm.volume = 0.52;
            await bgm.play();
            musicBtn.textContent = "♪";
        } catch (err) {
            musicBtn.textContent = "🔇";
        }
    }

    function noiseBuffer(duration) {
        const ctxA = state.audioCtx;
        const buffer = ctxA.createBuffer(1, ctxA.sampleRate * duration, ctxA.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }

    function sfxLaunch() {
        if (state.muted || !state.audioCtx) return;
        const ctxA = state.audioCtx;
        const osc = ctxA.createOscillator();
        const gain = ctxA.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(420, ctxA.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctxA.currentTime + 0.28);
        gain.gain.setValueAtTime(0.0001, ctxA.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.05, ctxA.currentTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + 0.32);
        osc.connect(gain).connect(ctxA.destination);
        osc.start();
        osc.stop(ctxA.currentTime + 0.34);
    }

    function sfxBoom(power) {
        if (state.muted || !state.audioCtx) return;
        const ctxA = state.audioCtx;
        const src = ctxA.createBufferSource();
        src.buffer = noiseBuffer(0.45);
        const filter = ctxA.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(900 + power * 700, ctxA.currentTime);
        filter.frequency.exponentialRampToValueAtTime(80, ctxA.currentTime + 0.4);
        const gain = ctxA.createGain();
        gain.gain.setValueAtTime(0.0001, ctxA.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.18 + power * 0.12, ctxA.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + 0.42);
        src.connect(filter).connect(gain).connect(ctxA.destination);
        src.start();
        src.stop(ctxA.currentTime + 0.45);

        const osc = ctxA.createOscillator();
        const g2 = ctxA.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(90, ctxA.currentTime);
        osc.frequency.exponentialRampToValueAtTime(38, ctxA.currentTime + 0.28);
        g2.gain.setValueAtTime(0.12 + power * 0.08, ctxA.currentTime);
        g2.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + 0.3);
        osc.connect(g2).connect(ctxA.destination);
        osc.start();
        osc.stop(ctxA.currentTime + 0.32);
    }

    function launch(tx, ty, power) {
        const x = tx + rand(-18, 18);
        const y = state.h + 8;
        const dx = tx - x;
        const dy = ty - y;
        const dist = Math.hypot(dx, dy);
        const speed = 6.4 + power * 2.8;
        state.rockets.push({
            x,
            y,
            tx,
            ty,
            vx: (dx / dist) * speed,
            vy: (dy / dist) * speed,
            hue: pick(pick(palettes)),
            power,
            trail: []
        });
        sfxLaunch();
        if (navigator.vibrate) navigator.vibrate(12);
    }

    function spawnParticle(p) {
        if (!p.seek && state.particles.length > 1800) {
            const idx = state.particles.findIndex((item) => !item.seek);
            if (idx >= 0) state.particles.splice(idx, 1);
        }
        p.px = p.x;
        p.py = p.y;
        state.particles.push(p);
    }

    function explode(x, y, hue, power, type) {
        const scale = 1.05 + power * 0.85;
        state.flashes.push({ x, y, life: 1, hue });
        sfxBoom(power);
        if (navigator.vibrate) navigator.vibrate(power > 0.7 ? [18, 30, 22] : 20);

        if (type === "heart") {
            heartBurst(x, y, scale);
            return;
        }
        if (type === "willow") {
            willowBurst(x, y, hue, scale);
            return;
        }
        if (type === "ring") {
            ringBurst(x, y, hue, scale);
            return;
        }
        peonyBurst(x, y, hue, scale);
        if (Math.random() < 0.35) ringBurst(x, y, hue + 20, scale * 0.72);
    }

    function peonyBurst(x, y, hue, scale) {
        const n = Math.floor(120 * scale + rand(30, 50));
        for (let i = 0; i < n; i++) {
            const a = rand(0, Math.PI * 2);
            const sp = rand(1.1, 3.8) * scale;
            spawnParticle({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 1,
                decay: rand(0.0035, 0.0065),
                hue: hue + rand(-16, 16),
                sat: rand(78, 98),
                light: rand(62, 80),
                size: rand(1.8, 3.4),
                gravity: 0.028,
                friction: 0.972,
                sparkle: Math.random() < 0.4
            });
        }
    }

    function willowBurst(x, y, hue, scale) {
        const n = Math.floor(54 * scale + 20);
        for (let i = 0; i < n; i++) {
            const a = rand(-Math.PI, 0);
            const sp = rand(1.1, 2.8) * scale;
            spawnParticle({
                x, y,
                vx: Math.cos(a) * sp * 1.15,
                vy: Math.sin(a) * sp,
                life: 1,
                decay: rand(0.0028, 0.005),
                hue: hue + rand(-8, 18),
                sat: 86,
                light: rand(64, 82),
                size: rand(1.6, 2.8),
                gravity: 0.055,
                friction: 0.992,
                sparkle: true
            });
        }
    }

    function ringBurst(x, y, hue, scale) {
        const n = Math.floor(42 * scale + 16);
        const sp = 2.7 * scale;
        for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n;
            spawnParticle({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 1,
                decay: rand(0.005, 0.009),
                hue: hue + rand(-10, 10),
                sat: 88,
                light: 68,
                size: 2.6,
                gravity: 0.02,
                friction: 0.978,
                sparkle: true
            });
        }
    }

    function heartBurst(x, y, scale) {
        for (let t = 0; t < Math.PI * 2; t += 0.11) {
            const hx = 16 * Math.pow(Math.sin(t), 3);
            const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
            spawnParticle({
                x, y,
                vx: hx * 0.13 * scale,
                vy: -hy * 0.13 * scale,
                life: 1,
                decay: 0.0055,
                hue: 338 + rand(-8, 8),
                sat: 86,
                light: 68,
                size: 2.8,
                gravity: 0.016,
                friction: 0.978,
                sparkle: true
            });
        }
    }

    function sampleText(text) {
        const off = document.createElement("canvas");
        const w = Math.min(920, Math.floor(state.w * 0.92));
        const h = Math.floor(state.h * 0.28);
        off.width = w;
        off.height = h;
        const octx = off.getContext("2d");
        const size = Math.floor(Math.min(w / Math.max(text.length * 0.72, 3), h * 0.72));
        octx.fillStyle = "#fff";
        octx.font = `700 ${size}px "Songti SC", "STSong", "Microsoft YaHei", Georgia, serif`;
        octx.textAlign = "center";
        octx.textBaseline = "middle";
        octx.fillText(text, w / 2, h / 2);
        const data = octx.getImageData(0, 0, w, h).data;
        const ox = (state.w - w) / 2;
        const oy = state.h * 0.22;
        const maxPoints = state.w < 500 ? 980 : 1280;
        let step = state.w < 500 ? 4 : 3;
        let points = [];
        do {
            points = [];
            for (let y = 0; y < h; y += step) {
                for (let x = 0; x < w; x += step) {
                    if (data[(y * w + x) * 4 + 3] > 140) {
                        points.push({ x: ox + x, y: oy + y });
                    }
                }
            }
            step += 1;
        } while (points.length > maxPoints && step < 10);
        return points;
    }

    function textShow(text, hue) {
        state.particles = state.particles.filter((p) => !p.seek);
        const points = sampleText(text);
        points.forEach((pt, i) => {
            spawnParticle({
                x: state.w / 2 + rand(-20, 20),
                y: state.h * 0.62,
                vx: rand(-1, 1),
                vy: rand(-1, 1),
                tx: pt.x,
                ty: pt.y,
                life: 1,
                decay: 0.0032,
                hue: hue + (i % 12),
                sat: 88,
                light: 74,
                size: 2.3,
                gravity: 0,
                friction: 0.9,
                sparkle: i % 5 === 0,
                seek: true,
                hold: 180
            });
        });
        sfxBoom(0.8);
    }

    function randomShowBurst() {
        const types = ["peony", "willow", "ring", "peony", "heart"];
        const x = rand(state.w * 0.18, state.w * 0.82);
        const y = rand(state.h * 0.16, state.h * 0.46);
        explode(x, y, pick(pick(palettes)), rand(0.55, 1), pick(types));
    }

    function drawSky() {
        const g = ctx.createLinearGradient(0, 0, 0, state.h);
        g.addColorStop(0, "#070b16");
        g.addColorStop(0.55, "#10182c");
        g.addColorStop(1, "#1a1420");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, state.w, state.h);

        const mx = state.w * 0.82;
        const my = state.h * 0.14;
        const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 70);
        moonGlow.addColorStop(0, "rgba(255, 232, 186, 0.28)");
        moonGlow.addColorStop(1, "transparent");
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 70, 0, Math.PI * 2);
        ctx.fill();
        const moon = ctx.createRadialGradient(mx - 6, my - 6, 4, mx, my, 26);
        moon.addColorStop(0, "#fff6d8");
        moon.addColorStop(0.7, "#f0d9a0");
        moon.addColorStop(1, "#d9bc78");
        ctx.fillStyle = moon;
        ctx.beginPath();
        ctx.arc(mx, my, 26, 0, Math.PI * 2);
        ctx.fill();

        const t = performance.now() / 1000;
        for (const s of state.stars) {
            const a = s.a * (0.55 + 0.45 * Math.sin(t * s.s + s.tw));
            ctx.fillStyle = `rgba(255, 244, 220, ${a})`;
            ctx.fillRect(s.x, s.y, s.r, s.r);
        }

        ctx.fillStyle = "#070910";
        ctx.beginPath();
        ctx.moveTo(0, state.h);
        const base = state.h * 0.86;
        ctx.lineTo(0, base + 18);
        const blocks = 14;
        for (let i = 0; i <= blocks; i++) {
            const x = (state.w / blocks) * i;
            const bh = 18 + ((i * 37) % 46);
            ctx.lineTo(x, base - bh);
            ctx.lineTo(x + state.w / blocks * 0.55, base - bh);
            ctx.lineTo(x + state.w / blocks * 0.55, base - bh + 16);
        }
        ctx.lineTo(state.w, state.h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(240, 195, 106, 0.55)";
        for (let i = 0; i < 28; i++) {
            const wx = ((i * 97) % Math.max(1, state.w - 12)) + 6;
            const wy = state.h * 0.86 - 8 - ((i * 19) % 36);
            if ((i * 13) % 3 !== 0) ctx.fillRect(wx, wy, 2, 3);
        }
    }

    function tick(ts) {
        const dt = Math.min(32, ts - (state.lastTs || ts)) / 16.67;
        state.lastTs = ts;
        drawSky();
        updateCharge();
        ctx.globalCompositeOperation = "lighter";

        for (let i = state.rockets.length - 1; i >= 0; i--) {
            const r = state.rockets[i];
            r.trail.push({ x: r.x, y: r.y });
            if (r.trail.length > 18) r.trail.shift();
            r.x += r.vx * dt;
            r.y += r.vy * dt;
            r.vy += 0.015 * dt;
            for (let k = 0; k < r.trail.length; k++) {
                const p = r.trail[k];
                ctx.fillStyle = `hsla(${r.hue}, 90%, 70%, ${k / r.trail.length})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = "#fff6d8";
            ctx.beginPath();
            ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
            const reached = r.vy >= -0.4 || r.y <= r.ty || Math.hypot(r.tx - r.x, r.ty - r.y) < 10;
            if (reached) {
                const kinds = r.power > 0.82 ? ["heart", "willow", "ring"] : ["peony", "willow", "ring", "peony"];
                explode(r.x, r.y, r.hue, r.power, pick(kinds));
                state.rockets.splice(i, 1);
            }
        }

        for (let i = state.flashes.length - 1; i >= 0; i--) {
            const f = state.flashes[i];
            f.life -= 0.08 * dt;
            if (f.life <= 0) {
                state.flashes.splice(i, 1);
                continue;
            }
            const rad = 40 + (1 - f.life) * 70;
            const grd = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
            grd.addColorStop(0, `hsla(${f.hue}, 90%, 80%, ${0.35 * f.life})`);
            grd.addColorStop(1, "transparent");
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
            ctx.fill();
        }

        for (let i = state.particles.length - 1; i >= 0; i--) {
            const p = state.particles[i];
            if (p.seek) {
                p.vx += (p.tx - p.x) * 0.08;
                p.vy += (p.ty - p.y) * 0.08;
                p.vx *= 0.72;
                p.vy *= 0.72;
                if (p.hold > 0) p.hold -= dt;
                else p.life -= p.decay * dt;
            } else {
                p.vx *= p.friction;
                p.vy *= p.friction;
                p.vy += p.gravity * dt;
                p.life -= p.decay * dt;
            }
            p.px = p.x;
            p.py = p.y;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.life <= 0) {
                state.particles.splice(i, 1);
                continue;
            }
            const alpha = Math.max(0, p.life);
            const flicker = p.sparkle ? 0.55 + 0.45 * Math.sin(ts / 40 + p.x) : 1;
            if (p.seek) ctx.globalCompositeOperation = "source-over";
            ctx.strokeStyle = `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${alpha * flicker * 0.7})`;
            ctx.lineWidth = p.size;
            ctx.beginPath();
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            ctx.fillStyle = `hsla(${p.hue}, ${p.sat}%, ${Math.min(92, p.light + 8)}%, ${alpha * flicker})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            if (p.seek) ctx.globalCompositeOperation = "lighter";
        }

        ctx.globalCompositeOperation = "source-over";
        requestAnimationFrame(tick);
    }

    function showPanel(el, on) {
        el.classList.toggle("hidden", !on);
    }

    function setPlayable(on) {
        state.playable = on;
        hud.classList.toggle("show", on && !state.finaleRunning);
    }

    function updateClocks() {
        const ms = remain();
        const text = formatRemain(ms);
        waitClock.textContent = text;
        miniClock.textContent = text;
        const before = ms > 0;
        toMidnight.classList.toggle("show", state.started && before);
        if (state.midnightArmed && state.started && ms <= 0) {
            state.midnightArmed = false;
            beginCountdown(true);
        }
        if (state.midnightArmed && state.started && ms <= 10000 && ms > 0 && state.playable && !state.finaleRunning) {
            state.midnightArmed = false;
            beginCountdown(true);
        }
    }

    function beginCountdown(fromMidnight) {
        showPanel(wait, false);
        setPlayable(false);
        finaleCopy.classList.remove("show");
        countOverlay.classList.add("show");
        let n = 10;
        countNum.textContent = String(n);
        const timer = setInterval(() => {
            n -= 1;
            if (n > 0) {
                countNum.textContent = String(n);
                return;
            }
            clearInterval(timer);
            const showYear = fromMidnight || remain() <= 0;
            const startVolley = () => {
                countOverlay.classList.remove("show");
                openingVolley();
                setPlayable(true);
            };
            if (showYear) {
                countNum.textContent = "2027";
                setTimeout(startVolley, 700);
            } else {
                startVolley();
            }
        }, 1000);
    }

    function openingVolley() {
        const shots = [
            [0.22, 0.34, 0.72, 0],
            [0.78, 0.30, 0.84, 220],
            [0.50, 0.20, 1.00, 460],
            [0.34, 0.26, 0.78, 720],
            [0.66, 0.24, 0.88, 980],
            [0.16, 0.38, 0.70, 1240],
            [0.84, 0.36, 0.92, 1500],
            [0.42, 0.18, 1.00, 1760],
            [0.58, 0.22, 0.96, 2040],
            [0.28, 0.32, 0.82, 2320],
            [0.72, 0.28, 0.90, 2600],
            [0.50, 0.16, 1.00, 2920]
        ];
        shots.forEach(([x, y, power, delay]) => {
            setTimeout(() => launch(state.w * x, state.h * y, power), delay);
        });
    }

    async function startShow() {
        ensureAudio();
        playBgm();
        state.started = true;
        showPanel(intro, false);
        if (remain() > 15000) {
            showPanel(wait, true);
        } else {
            beginCountdown(remain() <= 15000);
        }
    }

    function startFinale() {
        if (state.finaleRunning) return;
        state.finaleRunning = true;
        setPlayable(false);
        hud.classList.remove("show");
        const seq = [
            () => randomShowBurst(),
            () => randomShowBurst(),
            () => textShow("2027", 42),
            () => explode(state.w * 0.22, state.h * 0.2, 338, 0.9, "heart"),
            () => explode(state.w * 0.78, state.h * 0.2, 338, 0.9, "heart"),
            () => textShow(NAME, 330)
        ];
        const gap = 1400;
        seq.forEach((fn, i) => setTimeout(fn, 400 + i * gap));
        setTimeout(() => {
            finaleCopy.classList.add("show");
            state.finaleRunning = false;
            state.finaleDone = true;
        }, 400 + seq.length * gap + 1600);
    }

    function pointerPos(e) {
        const t = e.changedTouches ? e.changedTouches[0] : e;
        return { x: t.clientX, y: t.clientY };
    }

    function onDown(e) {
        if (!state.playable) return;
        if (e.target.closest("button")) return;
        const p = pointerPos(e);
        state.pointer = { ...p, t: performance.now() };
        chargeEl.style.left = p.x + "px";
        chargeEl.style.top = p.y + "px";
        chargeEl.classList.add("show");
        chargeFill.style.clipPath = "inset(0 0 100% 0)";
    }

    function onMove(e) {
        if (!state.pointer) return;
        const p = pointerPos(e);
        state.pointer.x = p.x;
        state.pointer.y = p.y;
        chargeEl.style.left = p.x + "px";
        chargeEl.style.top = p.y + "px";
        updateCharge();
    }

    function updateCharge() {
        if (!state.pointer) return;
        const held = Math.min(1, (performance.now() - state.pointer.t) / 900);
        chargeFill.style.clipPath = `inset(${(1 - held) * 100}% 0 0 0)`;
        chargeEl.style.left = state.pointer.x + "px";
        chargeEl.style.top = state.pointer.y + "px";
    }

    function onUp() {
        if (!state.pointer || !state.playable) {
            state.pointer = null;
            chargeEl.classList.remove("show");
            return;
        }
        const held = Math.min(1, (performance.now() - state.pointer.t) / 900);
        const power = 0.35 + held * 0.65;
        const ty = Math.max(state.h * 0.12, state.pointer.y);
        launch(state.pointer.x, ty, power);
        state.pointer = null;
        chargeEl.classList.remove("show");
    }

    document.getElementById("startBtn").addEventListener("click", startShow);
    document.getElementById("playNowBtn").addEventListener("click", () => {
        showPanel(wait, false);
        beginCountdown(false);
    });
    document.getElementById("stayWaitBtn").addEventListener("click", () => {
        showPanel(wait, false);
        setPlayable(true);
        hud.querySelector(".hint").textContent = "先随便放着 · 零点会再倒数一次";
    });
    document.getElementById("finaleBtn").addEventListener("click", startFinale);
    document.getElementById("keepPlayBtn").addEventListener("click", () => {
        finaleCopy.classList.remove("show");
        setPlayable(true);
    });
    musicBtn.addEventListener("click", async () => {
        state.muted = !state.muted;
        if (state.muted) {
            bgm.pause();
            musicBtn.textContent = "🔇";
        } else {
            ensureAudio();
            await playBgm();
        }
    });

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("resize", resize);

    resize();
    requestAnimationFrame(tick);
    setInterval(updateClocks, 250);
    updateClocks();
})();
