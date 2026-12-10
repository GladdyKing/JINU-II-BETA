const crypto = require('crypto');
const { getText, enc, num, pick } = require('../../lib/helpers');

const STOP = new Set('the a an and or of to in is it for on with as at by be this that are was from your you i we they he she'.split(' '));

const _m = {
    shorten: {
        usage: '.shorten <url>',
        async run(c) {
            const u = (c.text.match(/https?:\/\/\S+/) || [])[0];
            if (!u) return c.usage(this.usage);
            const { data } = await getText(`https://is.gd/create.php?format=simple&url=${enc(u)}`);
            if (!/^https?:/.test(data)) return c.reply('❌ ' + data);
            return c.card('🔗', 'Short link', [`🌐 Original: ${u.slice(0, 60)}${u.length > 60 ? '…' : ''}`, `✂️ Short: ${data.trim()}`]);
        },
    },
    fullshot: {
        usage: '.fullshot <url>   (full-page screenshot)',
        async run(c) {
            let u = c.argv[0];
            if (!u) return c.usage(this.usage);
            if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
            await c.reply('📸 Capturing full page…');
            return c.send({ image: { url: `https://image.thum.io/get/fullpage/width/1280/noanimate/${u}` }, caption: `📸 ${u}` });
        },
    },
    pwcheck: {
        usage: '.pwcheck <password>   (checked locally, never sent anywhere)',
        async run(c) {
            const p = c.args;
            if (!p) return c.usage(this.usage);
            let pool = 0;
            if (/[a-z]/.test(p)) pool += 26;
            if (/[A-Z]/.test(p)) pool += 26;
            if (/\d/.test(p)) pool += 10;
            if (/[^A-Za-z0-9]/.test(p)) pool += 32;
            const bits = Math.round(p.length * Math.log2(pool || 1));
            const common = /^(password|123456|qwerty|admin|letmein|welcome|iloveyou)/i.test(p) || /(.)\1{3,}/.test(p);
            const score = common ? 0 : bits;
            const lvl =
                score < 28 ? '🔴 Very weak' : score < 40 ? '🟠 Weak' : score < 60 ? '🟡 Fair' : score < 80 ? '🟢 Strong' : '💪 Very strong';
            return c.card(
                '🔐',
                'Password check',
                [
                    `📏 Length: ${p.length}`,
                    `🔤 Lower:${/[a-z]/.test(p) ? '✅' : '❌'} Upper:${/[A-Z]/.test(p) ? '✅' : '❌'} Digits:${/\d/.test(p) ? '✅' : '❌'} Symbols:${/[^A-Za-z0-9]/.test(p) ? '✅' : '❌'}`,
                    `🧮 Entropy: ~${bits} bits`,
                    `🛡️ Strength: ${lvl}`,
                    common ? '⚠️ Contains a common/repeating pattern' : '',
                    '',
                    '🗑️ _Delete your message now._',
                ].filter((x, i, a) => x !== '' || a[i - 1] !== '')
            );
        },
    },
    randomcolor: {
        usage: '.randomcolor',
        async run(c) {
            const r = Math.floor(Math.random() * 256),
                g = Math.floor(Math.random() * 256),
                b = Math.floor(Math.random() * 256);
            const hex =
                '#' +
                [r, g, b]
                    .map((n) => n.toString(16).padStart(2, '0'))
                    .join('')
                    .toUpperCase();
            const mx = Math.max(r, g, b) / 255,
                mn = Math.min(r, g, b) / 255,
                l = (mx + mn) / 2;
            const buf = await require('../../lib/imgtools').solidPng(r, g, b);
            return c.send({
                image: buf,
                caption: require('../../lib/ui').card('🎨', 'Random color', [
                    `🔖 HEX: ${hex}`,
                    `🔴 RGB: ${r}, ${g}, ${b}`,
                    `💡 Lightness: ${Math.round(l * 100)}%`,
                ]),
            });
        },
    },
    hashtag: {
        usage: '.hashtag <text>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const words = [
                ...new Set(
                    c.text
                        .toLowerCase()
                        .replace(/[^a-z0-9\s]/g, '')
                        .split(/\s+/)
                        .filter((w) => w.length > 2 && !STOP.has(w))
                ),
            ];
            if (!words.length) return c.reply('❌ Not enough words.');
            const tags = words.slice(0, 12).map((w) => '#' + w);
            if (words.length > 1) tags.push('#' + words.slice(0, 3).join(''));
            return c.card('#️⃣', 'Hashtags', [tags.join(' ')]);
        },
    },
    pickone: {
        usage: '.pickone <a | b | c>   (or separate with commas)',
        async run(c) {
            const opts = c.args
                .split(/\s*[|,]\s*/)
                .map((s) => s.trim())
                .filter(Boolean);
            if (opts.length < 2) return c.usage(this.usage);
            return c.card('🎯', 'I pick…', [`✅ *${pick(opts)}*`, '', `📋 From: ${opts.join(', ')}`]);
        },
    },
    countdowntext: {
        usage: '.countdowntext <YYYY-MM-DD> [label]',
        async run(c) {
            const m = (c.argv[0] || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return c.usage(this.usage);
            const target = new Date(+m[1], +m[2] - 1, +m[3]),
                now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const days = Math.round((target - today) / 86400000);
            const label = c.argv.slice(1).join(' ') || c.argv[0];
            const txt =
                days > 0
                    ? `⏳ *${days}* day${days === 1 ? '' : 's'} until ${label}`
                    : days === 0
                      ? `🎉 *${label}* is TODAY!`
                      : `✅ ${label} was ${-days} day${days === -1 ? '' : 's'} ago`;
            return c.card('⏱️', 'Countdown', [txt, days > 6 ? `📆 ≈ ${Math.floor(days / 7)} weeks ${days % 7} days` : '']);
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Utilities', ...cmd }));
