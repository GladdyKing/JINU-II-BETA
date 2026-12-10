const crypto = require('crypto');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function b32enc(buf) {
    let bits = '',
        out = '';
    for (const b of buf) bits += b.toString(2).padStart(8, '0');
    for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
    while (out.length % 8) out += '=';
    return out;
}
function b32dec(s) {
    s = s.replace(/=+$/, '').toUpperCase();
    let bits = '';
    for (const ch of s) {
        const i = B32.indexOf(ch);
        if (i < 0) throw new Error('bad base32');
        bits += i.toString(2).padStart(5, '0');
    }
    const out = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
    return Buffer.from(out);
}
const b64u = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');

const _m = {
    rot47: {
        usage: '.rot47 <text>   (same command encodes & decodes)',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            return c.reply(
                [...c.text]
                    .map((ch) => {
                        const n = ch.charCodeAt(0);
                        return n >= 33 && n <= 126 ? String.fromCharCode(33 + ((n + 14) % 94)) : ch;
                    })
                    .join('')
            );
        },
    },
    a1z26: {
        usage: '.a1z26 <text or numbers>   e.g. .a1z26 hello  /  .a1z26 8 5 12 12 15',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            if (/^[\d\s\-,/]+$/.test(c.text))
                return c.reply(
                    c.text
                        .trim()
                        .split(/\s*\/\s*|\s{3,}/)
                        .map((w) =>
                            w
                                .split(/[\s\-,]+/)
                                .filter(Boolean)
                                .map((n) => (n >= 1 && n <= 26 ? String.fromCharCode(64 + +n) : '?'))
                                .join('')
                        )
                        .join(' ')
                );
            return c.reply(
                c.text
                    .toUpperCase()
                    .split(/\s+/)
                    .map((w) =>
                        [...w]
                            .filter((ch) => /[A-Z]/.test(ch))
                            .map((ch) => ch.charCodeAt(0) - 64)
                            .join('-')
                    )
                    .join('  /  ')
            );
        },
    },
    vigenere: {
        usage: '.vigenere <enc|dec> <key> <text>',
        async run(c) {
            const [mode, key] = c.argv,
                text = c.args.split(/\s+/).slice(2).join(' ') || c.quotedText;
            const k = (key || '').toUpperCase().replace(/[^A-Z]/g, '');
            if (!['enc', 'dec'].includes((mode || '').toLowerCase()) || !k || !text) return c.usage(this.usage);
            let i = 0;
            const dir = mode.toLowerCase() === 'enc' ? 1 : -1;
            return c.reply(
                [...text]
                    .map((ch) => {
                        const up = ch >= 'A' && ch <= 'Z',
                            lo = ch >= 'a' && ch <= 'z';
                        if (!up && !lo) return ch;
                        const base = up ? 65 : 97,
                            s = k.charCodeAt(i++ % k.length) - 65;
                        return String.fromCharCode(((ch.charCodeAt(0) - base + dir * s + 26) % 26) + base);
                    })
                    .join('')
            );
        },
    },
    base32: {
        usage: '.base32 <enc|dec> <text>   (default: encode)',
        async run(c) {
            let mode = 'enc',
                text = c.text;
            if (/^(enc|dec)\s/i.test(c.args)) {
                mode = c.argv[0].toLowerCase();
                text = c.args.replace(/^\S+\s+/, '');
            } else if (/^(enc|dec)$/i.test(c.argv[0] || '')) {
                mode = c.argv[0].toLowerCase();
                text = c.quotedText;
            }
            if (!text) return c.usage(this.usage);
            try {
                return c.reply(mode === 'enc' ? b32enc(Buffer.from(text, 'utf8')) : b32dec(text.trim()).toString('utf8'));
            } catch {
                return c.reply('❌ Invalid Base32 input.');
            }
        },
    },
    jwtdecode: {
        usage: '.jwtdecode <token>   (decoded locally, signature not verified)',
        async run(c) {
            const t = (c.text.match(/[\w-]+\.[\w-]+\.[\w-]*/) || [])[0];
            if (!t) return c.usage(this.usage);
            try {
                const [h, p] = t.split('.'),
                    head = JSON.parse(b64u(h)),
                    pay = JSON.parse(b64u(p));
                const when = (n) => (n ? new Date(n * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : null);
                const lines = ['*Header*', JSON.stringify(head, null, 1), '', '*Payload*', JSON.stringify(pay, null, 1), ''];
                if (pay.iat) lines.push(`🕒 Issued: ${when(pay.iat)}`);
                if (pay.exp) lines.push(`⌛ Expires: ${when(pay.exp)} ${pay.exp * 1000 < Date.now() ? '❌ EXPIRED' : '✅ valid'}`);
                return c.card('🔓', 'Jwt decode', lines);
            } catch {
                return c.reply('❌ Not a valid JWT.');
            }
        },
    },
    hmac: {
        usage: '.hmac <sha256|sha1|sha512|md5> <key> <text>',
        async run(c) {
            const [algo, key] = c.argv,
                text = c.args.split(/\s+/).slice(2).join(' ') || c.quotedText;
            if (!['sha1', 'sha256', 'sha384', 'sha512', 'md5'].includes((algo || '').toLowerCase()) || !key || !text)
                return c.usage(this.usage);
            return c.card('🔏', `Hmac-${algo.toUpperCase()}`, [crypto.createHmac(algo.toLowerCase(), key).update(text).digest('hex')]);
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Encoding', ...cmd }));
