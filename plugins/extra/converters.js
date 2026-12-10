const { num } = require('../../lib/helpers');

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const parseTime = (s) => {
    const p = String(s).split(':').map(Number);
    if (p.some(isNaN)) return null;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60;
};
const fmtT = (sec) => {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600),
        m = Math.floor((sec % 3600) / 60),
        s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
};

const _m = {
    bmr: {
        usage: '.bmr <weight kg> <height cm> <age> <m|f>',
        async run(c) {
            const [w, h, a] = c.argv.map(parseFloat),
                sex = (c.argv[3] || '').toLowerCase()[0];
            if (!w || !h || !a || !['m', 'f'].includes(sex)) return c.usage(this.usage);
            const bmr = 10 * w + 6.25 * h - 5 * a + (sex === 'm' ? 5 : -161);
            const act = [
                ['🪑 Sedentary', 1.2],
                ['🚶 Light', 1.375],
                ['🏃 Moderate', 1.55],
                ['🏋️ Active', 1.725],
                ['🔥 Very active', 1.9],
            ];
            return c.card('🔥', 'Basal metabolic rate', [
                `⚡ BMR: *${num(bmr, 0)} kcal/day*`,
                '',
                '📊 Daily calories (TDEE):',
                ...act.map(([n, f]) => `${n}: ${num(bmr * f, 0)} kcal`),
                '',
                `⚖️ BMI: ${num(w / (h / 100) ** 2, 1)}`,
            ]);
        },
    },
    pace: {
        usage: '.pace <distance km> <time>   e.g. .pace 10 52:30',
        async run(c) {
            const d = parseFloat(c.argv[0]),
                t = parseTime(c.argv[1] || '');
            if (!d || !t) return c.usage(this.usage);
            return c.card('🏃', 'Running pace', [
                `📏 ${d} km in ${fmtT(t)}`,
                `⏱️ Pace: *${fmtT(t / d)} /km*`,
                `⏱️ Pace: ${fmtT(t / (d / 1.609344))} /mile`,
                `💨 Speed: ${num(d / (t / 3600))} km/h`,
                '',
                `🏁 5K: ${fmtT((t / d) * 5)} | 10K: ${fmtT((t / d) * 10)}`,
                `🏁 Half: ${fmtT((t / d) * 21.0975)} | Full: ${fmtT((t / d) * 42.195)}`,
            ]);
        },
    },
    tax: {
        usage: '.tax <amount> <rate%> [incl]   (incl = amount already includes tax)',
        async run(c) {
            const a = parseFloat(c.argv[0]),
                r = parseFloat(c.argv[1]),
                incl = /incl/i.test(c.argv[2] || '');
            if (isNaN(a) || isNaN(r)) return c.usage(this.usage);
            const net = incl ? a / (1 + r / 100) : a,
                tax = incl ? a - net : (a * r) / 100;
            return c.card('🧾', 'Tax', [`💵 Net: ${num(net)}`, `🏛️ Tax (${r}%): ${num(tax)}`, `💰 Total: *${num(net + tax)}*`]);
        },
    },
    margin: {
        usage: '.margin <cost> <selling price>',
        async run(c) {
            const cost = parseFloat(c.argv[0]),
                price = parseFloat(c.argv[1]);
            if (isNaN(cost) || isNaN(price) || !price) return c.usage(this.usage);
            const profit = price - cost;
            return c.card('📈', 'Profit margin', [
                `💵 Cost: ${num(cost)} | 🏷️ Price: ${num(price)}`,
                `💰 Profit: *${num(profit)}*`,
                `📊 Margin: ${num((profit / price) * 100)}%`,
                `📈 Markup: ${cost ? num((profit / cost) * 100) : '—'}%`,
            ]);
        },
    },
    ratio: {
        usage: '.ratio <a:b> [value of a]   e.g. .ratio 16:9 1920',
        async run(c) {
            const m = (c.argv[0] || '').match(/^(\d+(?:\.\d+)?)[:/x](\d+(?:\.\d+)?)$/);
            if (!m) return c.usage(this.usage);
            const a = +m[1],
                b = +m[2],
                k = 1000,
                g = gcd(Math.round(a * k), Math.round(b * k)),
                sa = Math.round(a * k) / g,
                sb = Math.round(b * k) / g;
            const lines = [`📐 Simplified: *${sa}:${sb}*`, `🔢 Decimal: ${num(a / b, 4)}`];
            if (c.argv[1]) {
                const v = parseFloat(c.argv[1]);
                lines.push(`↔️ If first = ${v} → second = *${num((v * b) / a)}*`, `↕️ If second = ${v} → first = *${num((v * a) / b)}*`);
            }
            return c.card('📐', 'Ratio', lines);
        },
    },
    fraction: {
        usage: '.fraction <decimal>   e.g. .fraction 0.375',
        async run(c) {
            const x = parseFloat(c.argv[0]);
            if (isNaN(x)) return c.usage(this.usage);
            const neg = x < 0,
                v = Math.abs(x),
                whole = Math.floor(v),
                f = v - whole;
            let best = [Math.round(f), 1];
            for (let d = 1; d <= 10000; d++) {
                const n = Math.round(f * d);
                if (Math.abs(f - n / d) < 1e-9) {
                    best = [n, d];
                    break;
                }
            }
            const g = gcd(best[0], best[1]) || 1;
            let n = best[0] / g,
                d = best[1] / g;
            const improper = whole * d + n,
                sign = neg ? '-' : '';
            return c.card(
                '➗',
                'Decimal → fraction',
                [
                    `🔢 ${x}`,
                    `➗ Fraction: *${sign}${improper}/${d}*`,
                    whole && n ? `🧮 Mixed: ${sign}${whole} ${n}/${d}` : '',
                    `📊 Percent: ${num(x * 100, 4)}%`,
                ].filter(Boolean)
            );
        },
    },
    ncr: {
        usage: '.ncr <n> <r>   (combinations & permutations)',
        async run(c) {
            const n = parseInt(c.argv[0]),
                r = parseInt(c.argv[1]);
            if (isNaN(n) || isNaN(r) || n < 0 || r < 0 || r > n || n > 1000) return c.usage(this.usage + '\n(0 ≤ r ≤ n ≤ 1000)');
            let p = 1n;
            for (let i = 0; i < r; i++) p *= BigInt(n - i);
            let f = 1n;
            for (let i = 2n; i <= BigInt(r); i++) f *= i;
            return c.card('🔢', 'Combinations', [`C(${n},${r}) = *${(p / f).toString()}*`, `P(${n},${r}) = ${p.toString()}`]);
        },
    },
    kmh: {
        usage: '.kmh <value> [kmh|mph|ms|kn]   e.g. .kmh 100  or  .kmh 60 mph',
        async run(c) {
            const v = parseFloat(c.argv[0]);
            if (isNaN(v)) return c.usage(this.usage);
            const unit = (c.argv[1] || 'kmh').toLowerCase().replace(/[^a-z]/g, '');
            const toMs = { kmh: 1 / 3.6, kph: 1 / 3.6, mph: 0.44704, ms: 1, mps: 1, kn: 0.514444, knots: 0.514444 }[unit];
            if (!toMs) return c.usage(this.usage);
            const ms = v * toMs;
            return c.card('💨', 'Speed converter', [
                `🚗 ${num(ms * 3.6)} km/h`,
                `🇬🇧 ${num(ms / 0.44704)} mph`,
                `🏃 ${num(ms)} m/s`,
                `⚓ ${num(ms / 0.514444)} knots`,
            ]);
        },
    },
    sci: {
        usage: '.sci <number>   e.g. .sci 123456 or .sci 1.2e-5',
        async run(c) {
            const x = Number(c.argv[0]);
            if (!isFinite(x)) return c.usage(this.usage);
            const e = x === 0 ? 0 : Math.floor(Math.log10(Math.abs(x))),
                eng = Math.floor(e / 3) * 3;
            return c.card('🔬', 'Scientific notation', [
                `🔢 Number: ${x.toLocaleString('en-US', { maximumFractionDigits: 20 })}`,
                `🧪 Scientific: *${x.toExponential()}*`,
                `⚙️ Engineering: ${Number((x / 10 ** eng).toPrecision(12))}e${eng}`,
                `✖️ ${Number((x / 10 ** e).toPrecision(12))} × 10^${e}`,
            ]);
        },
    },
    dayofyear: {
        usage: '.dayofyear [YYYY-MM-DD]',
        async run(c) {
            const m = (c.argv[0] || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
            const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
            const y = d.getFullYear(),
                start = new Date(y, 0, 0),
                doy = Math.round((new Date(y, d.getMonth(), d.getDate()) - start) / 86400000);
            const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0,
                total = leap ? 366 : 365;
            const t = new Date(Date.UTC(y, d.getMonth(), d.getDate())),
                dn = t.getUTCDay() || 7;
            t.setUTCDate(t.getUTCDate() + 4 - dn);
            const wk = Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
            return c.card('📆', 'Day of the year', [
                `📅 ${d.toDateString()}`,
                `🔢 Day *${doy}* of ${total}`,
                `🗓️ ISO week: ${wk}`,
                `⏳ Days left: ${total - doy}`,
                `📊 Year done: ${num((doy / total) * 100, 1)}%`,
            ]);
        },
    },
    hoursdiff: {
        usage: '.hoursdiff <start> <end>   e.g. .hoursdiff 08:30 17:45  (or 2026-12-01T08:00 2026-12-03T17:00)',
        async run(c) {
            const [a, b] = c.argv;
            if (!a || !b) return c.usage(this.usage);
            const clock = /^\d{1,2}:\d{2}$/;
            let ms;
            if (clock.test(a) && clock.test(b)) {
                const f = (s) => s.split(':').reduce((h, m) => h * 60 + +m);
                ms = (f(b) - f(a)) * 60000;
                if (ms < 0) ms += 86400000;
            } else {
                const A = new Date(a),
                    B = new Date(b);
                if (isNaN(A) || isNaN(B)) return c.usage(this.usage);
                ms = B - A;
            }
            const mins = Math.round(Math.abs(ms) / 60000);
            return c.card('⏱️', 'Time difference', [
                `🕐 ${a} → ${b}`,
                `⌛ *${Math.floor(mins / 60)}h ${mins % 60}m*`,
                `🔢 Decimal: ${num(mins / 60)} hours`,
                `📏 ${mins} minutes`,
            ]);
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Converters', ...cmd }));
