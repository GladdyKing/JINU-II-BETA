const { num } = require('../../lib/helpers');

const SUP = {
    0: '⁰',
    1: '¹',
    2: '²',
    3: '³',
    4: '⁴',
    5: '⁵',
    6: '⁶',
    7: '⁷',
    8: '⁸',
    9: '⁹',
    '+': '⁺',
    '-': '⁻',
    '=': '⁼',
    '(': '⁽',
    ')': '⁾',
    a: 'ᵃ',
    b: 'ᵇ',
    c: 'ᶜ',
    d: 'ᵈ',
    e: 'ᵉ',
    f: 'ᶠ',
    g: 'ᵍ',
    h: 'ʰ',
    i: 'ⁱ',
    j: 'ʲ',
    k: 'ᵏ',
    l: 'ˡ',
    m: 'ᵐ',
    n: 'ⁿ',
    o: 'ᵒ',
    p: 'ᵖ',
    r: 'ʳ',
    s: 'ˢ',
    t: 'ᵗ',
    u: 'ᵘ',
    v: 'ᵛ',
    w: 'ʷ',
    x: 'ˣ',
    y: 'ʸ',
    z: 'ᶻ',
    A: 'ᴬ',
    B: 'ᴮ',
    D: 'ᴰ',
    E: 'ᴱ',
    G: 'ᴳ',
    H: 'ᴴ',
    I: 'ᴵ',
    J: 'ᴶ',
    K: 'ᴷ',
    L: 'ᴸ',
    M: 'ᴹ',
    N: 'ᴺ',
    O: 'ᴼ',
    P: 'ᴾ',
    R: 'ᴿ',
    T: 'ᵀ',
    U: 'ᵁ',
    V: 'ⱽ',
    W: 'ᵂ',
};
const NATO = {
    a: 'Alfa',
    b: 'Bravo',
    c: 'Charlie',
    d: 'Delta',
    e: 'Echo',
    f: 'Foxtrot',
    g: 'Golf',
    h: 'Hotel',
    i: 'India',
    j: 'Juliett',
    k: 'Kilo',
    l: 'Lima',
    m: 'Mike',
    n: 'November',
    o: 'Oscar',
    p: 'Papa',
    q: 'Quebec',
    r: 'Romeo',
    s: 'Sierra',
    t: 'Tango',
    u: 'Uniform',
    v: 'Victor',
    w: 'Whiskey',
    x: 'X-ray',
    y: 'Yankee',
    z: 'Zulu',
    0: 'Zero',
    1: 'One',
    2: 'Two',
    3: 'Three',
    4: 'Four',
    5: 'Five',
    6: 'Six',
    7: 'Seven',
    8: 'Eight',
    9: 'Nine',
};

const needText = (name, fn) => ({
    usage: `.${name} <text>   (or reply to a message)`,
    async run(c) {
        if (!c.text) return c.usage(this.usage);
        return c.reply(await fn(c.text, c));
    },
});
const combine = (ch) => (t) => [...t].map((x) => (x === ' ' || x === '\n' ? x : x + ch)).join('');

const _m = {
    swapcase: needText('swapcase', (t) => [...t].map((x) => (x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase())).join('')),
    sentencecase: needText('sentencecase', (t) => t.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, p, l) => p + l.toUpperCase())),
    striphtml: needText('striphtml', (t) =>
        t
            .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
            .replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/\n\s*\n+/g, '\n')
            .trim()
    ),
    numberlines: needText('numberlines', (t) =>
        t
            .split('\n')
            .map((l, i) => `${String(i + 1).padStart(2, '0')}. ${l}`)
            .join('\n')
    ),
    wordfreq: {
        usage: '.wordfreq <text>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const words = c.text.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [],
                m = {};
            words.forEach((w) => (m[w] = (m[w] || 0) + 1));
            const top = Object.entries(m)
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                .slice(0, 10);
            return c.card('📊', 'Word frequency', [
                `🔤 ${words.length} words • ${Object.keys(m).length} unique`,
                '',
                ...top.map(([w, n], i) => `${i + 1}. ${w} — ${n}`),
            ]);
        },
    },
    readtime: {
        usage: '.readtime <text>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const w = (c.text.match(/\S+/g) || []).length,
                s = Math.round((w / 230) * 60),
                sp = Math.round((w / 130) * 60);
            const f = (x) => (x < 60 ? `${x}s` : `${Math.floor(x / 60)}m ${x % 60}s`);
            return c.card('📖', 'Reading time', [
                `📝 ${w} words • ${c.text.length} chars`,
                `👀 Reading: *${f(s)}*`,
                `🎙️ Speaking: ${f(sp)}`,
            ]);
        },
    },
    uniquewords: {
        usage: '.uniquewords <text>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const all = c.text.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [],
                u = [...new Set(all)];
            return c.card('🔠', 'Unique words', [
                `🔤 Total: ${all.length} • Unique: *${u.length}*`,
                '',
                u.slice(0, 80).join(', ') + (u.length > 80 ? ' …' : ''),
            ]);
        },
    },
    nato: needText('nato', (t) => [...t.toLowerCase()].map((ch) => NATO[ch] || (ch === ' ' ? '/' : ch)).join(' ')),
    strike: needText('strike', combine('\u0336')),
    underline: needText('underline', combine('\u0332')),
    wavy: needText('wavy', combine('\u0334')),
    superscript: needText('superscript', (t) => [...t].map((x) => SUP[x] || x).join('')),
    textbox: {
        usage: '.textbox <text>',
        async run(c) {
            if (!c.text) return c.usage(this.usage);
            const lines = c.text.split('\n').flatMap((l) => l.match(/.{1,30}/g) || ['']),
                w = Math.max(...lines.map((l) => [...l].length));
            return c.reply(
                '```\n╔' +
                    '═'.repeat(w + 2) +
                    '╗\n' +
                    lines.map((l) => '║ ' + l + ' '.repeat(w - [...l].length) + ' ║').join('\n') +
                    '\n╚' +
                    '═'.repeat(w + 2) +
                    '╝\n```'
            );
        },
    },
    wrap: {
        usage: '.wrap <width> <text>   e.g. .wrap 20 some long text',
        async run(c) {
            const w = parseInt(c.argv[0]);
            if (!w || w < 5 || w > 200) return c.usage(this.usage);
            const text = c.args.replace(/^\s*\d+\s*/, '') || c.quotedText;
            if (!text) return c.usage(this.usage);
            const out = [];
            let line = '';
            for (const word of text.split(/\s+/)) {
                if (!line) line = word;
                else if ((line + ' ' + word).length <= w) line += ' ' + word;
                else {
                    out.push(line);
                    line = word;
                }
                while (line.length > w) {
                    out.push(line.slice(0, w));
                    line = line.slice(w);
                }
            }
            if (line) out.push(line);
            return c.reply('```\n' + out.join('\n') + '\n```');
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Text Tools', ...cmd }));
