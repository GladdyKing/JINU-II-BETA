const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { getJSON, enc } = require('../../lib/helpers');
const ui = require('../../lib/ui');
const C = (name, category, usage, run) => ({ name, category, usage, run });
const pick = (a) => a[crypto.randomInt(a.length)];
const nums = (c) => c.argv.map(Number);

const FX = {
    bass: 'bass=g=15',
    nightcore: 'asetrate=44100*1.25,aresample=44100',
    slowed: 'asetrate=44100*0.85,aresample=44100',
    reverb: 'aecho=0.8:0.9:60:0.4',
    robot: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
    deep: 'asetrate=44100*0.75,aresample=44100,atempo=1.33',
    reverseaudio: 'areverse',
    tomp3: 'anull',
};
const audio = Object.entries(FX).map(([name, filter]) =>
    C(name, 'Audio', `.${name} (reply to audio/video)`, async (c) => {
        const q = c.message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const type = q?.audioMessage ? 'audio' : q?.videoMessage ? 'video' : null;
        if (!type) return c.reply('❌ Reply to an audio or video.');
        const media = q[`${type}Message`];
        if (media.viewOnce || media.fileLength > 15e6) return c.reply('❌ That file is not supported.');
        const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
        const chunks = [];
        for await (const x of await downloadContentFromMessage(media, type)) chunks.push(x);
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-')),
            i = path.join(dir, 'in'),
            o = path.join(dir, 'out.mp3');
        try {
            fs.writeFileSync(i, Buffer.concat(chunks));
            await new Promise((ok, no) =>
                execFile(
                    'ffmpeg',
                    ['-y', '-i', i, '-vn', '-ar', '44100', '-af', `aresample=44100,${filter}`, o],
                    { timeout: 60000 },
                    (e) => (e ? no(e) : ok())
                )
            );
            await c.send({ audio: fs.readFileSync(o), mimetype: 'audio/mpeg' });
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    })
);

module.exports = [
    ...audio,
    C('rps', 'Games', '.rps rock|paper|scissors', (c) => {
        const all = ['rock', 'paper', 'scissors'],
            me = all.indexOf(c.args.toLowerCase());
        if (me < 0) return c.usage('.rps rock|paper|scissors');
        const bot = crypto.randomInt(3);
        return c.reply(`🤖 ${all[bot]} — ${['Draw', 'You win', 'You lose'][(me - bot + 3) % 3]}`);
    }),
    C('dice', 'Games', '.dice', (c) => c.reply(`🎲 ${crypto.randomInt(1, 7)}`)),
    C('coinflip', 'Games', '.coinflip', (c) => c.reply(`🪙 ${pick(['Heads', 'Tails'])}`)),
    C('slots', 'Games', '.slots', (c) => {
        const r = [0, 1, 2].map(() => pick(['🍒', '🍋', '⭐', '7️⃣']));
        return c.reply(`🎰 ${r.join(' ')}\n${new Set(r).size === 1 ? 'JACKPOT!' : 'Try again.'}`);
    }),
    C('wyr', 'Games', '.wyr', (c) =>
        c.reply(
            '🤔 Would you rather ' +
                pick([
                    'be able to fly or be invisible?',
                    'have free data forever or free food forever?',
                    'never use WhatsApp again or never watch football again?',
                    'be rich and busy or comfortable and free?',
                ])
        )
    ),
    C('password', 'Utilities', '.password [length]', (c) => {
        const n = Math.min(Math.max(parseInt(c.args, 10) || 16, 8), 64),
            s = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
        return c.reply(Array.from({ length: n }, () => s[crypto.randomInt(s.length)]).join(''));
    }),
    C('uuid', 'Utilities', '.uuid', (c) => c.reply(crypto.randomUUID())),
    C('bmi', 'Utilities', '.bmi <kg> <cm>', (c) => {
        const [w, h] = nums(c);
        if (!(w > 0 && h > 0)) return c.usage('.bmi <kg> <cm>');
        return c.reply(`⚖️ BMI: ${(w / (h / 100) ** 2).toFixed(1)}`);
    }),
    C('age', 'Utilities', '.age YYYY-MM-DD', (c) => {
        const d = new Date(c.args),
            t = new Date();
        if (isNaN(d) || d > t) return c.usage('.age YYYY-MM-DD');
        let y = t.getFullYear() - d.getFullYear();
        if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) y--;
        return c.reply(`🎂 ${y} years`);
    }),
    C('discount', 'Utilities', '.discount <price> <percent>', (c) => {
        const [p, d] = nums(c);
        if (!(p > 0 && d >= 0 && d <= 100)) return c.usage('.discount <price> <percent>');
        return c.reply(`🏷️ Pay ${(p * (1 - d / 100)).toFixed(2)}`);
    }),
    C('loan', 'Utilities', '.loan <amount> <yearly%> <months>', (c) => {
        const [a, r, n] = nums(c);
        if (!(a > 0 && r >= 0 && n > 0)) return c.usage('.loan <amount> <yearly%> <months>');
        const i = r / 1200,
            m = i ? (a * i) / (1 - (1 + i) ** -n) : a / n;
        return c.reply(`🏦 Monthly: ${m.toFixed(2)}`);
    }),
    C('worldtime', 'Utilities', '.worldtime Africa/Harare', (c) => {
        try {
            return c.reply('🕒 ' + new Date().toLocaleString('en-GB', { timeZone: c.args || 'Africa/Harare' }));
        } catch {
            return c.reply('❌ Use a zone like Europe/London');
        }
    }),
    C('qr', 'Utilities', '.qr <text>', async (c) => {
        if (!c.args) return c.usage('.qr <text>');
        return c.send({ image: await require('qrcode').toBuffer(c.args, { width: 512 }) });
    }),
    C('wiki', 'Search & Info', '.wiki <topic>', async (c) => {
        if (!c.args) return c.usage('.wiki <topic>');
        const d = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${enc(c.args)}`, {
            headers: { 'User-Agent': 'JINU-II-BETA-Bot/2.0 (https://github.com/GladdyKing/JINU-II-BETA)' },
        });
        return c.reply(ui.card('📚', d.title, [d.extract]));
    }),
    C('define', 'Search & Info', '.define <word>', async (c) => {
        if (!c.args) return c.usage('.define <word>');
        const d = await getJSON(`https://api.dictionaryapi.dev/api/v2/entries/en/${enc(c.args)}`);
        return c.reply(
            ui.card(
                '📖',
                d[0].word,
                d[0].meanings.slice(0, 3).map((m) => `${m.partOfSpeech}: ${m.definitions[0].definition}`)
            )
        );
    }),
];
