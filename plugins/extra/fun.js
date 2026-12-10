const { getJSON, enc, pick } = require('../../lib/helpers');
const { card } = require('../../lib/ui');
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

const img = (url, emoji, title) => async (c) => c.send({ image: { url: await url() }, caption: card(emoji, title, ['Here you go!']) });

const _m = {
    dadjoke: {
        usage: '.dadjoke',
        async run(c) {
            const d = await getJSON('https://icanhazdadjoke.com/');
            return c.card('👨', 'Dad joke', [d.joke]);
        },
    },
    chuck: {
        usage: '.chuck',
        async run(c) {
            const d = await getJSON('https://api.chucknorris.io/jokes/random');
            return c.card('🥋', 'Chuck norris', [d.value]);
        },
    },
    catfact: {
        usage: '.catfact',
        async run(c) {
            const d = await getJSON('https://catfact.ninja/fact');
            return c.card('🐱', 'Cat fact', [d.fact]);
        },
    },
    kanye: {
        usage: '.kanye',
        async run(c) {
            const OFFLINE = [
                'Everything you do in life stems from either fear or love.',
                "I feel like I'm too busy writing history to read it.",
                'Believe in your flyness... conquer your shyness.',
                'Sometimes you have to get rid of everything.',
                'Burn that excel spreadsheet.',
                'Keep your nose out the sky, keep your heart to god, and keep your face to the rising sun.',
            ];
            let quote;
            try {
                quote = (await getJSON('https://api.kanye.rest/', { retries: 1, timeout: 8000 }))?.quote;
            } catch (_) {}
            return c.card('🎤', 'Kanye says', [`"${quote || OFFLINE[Math.floor(Math.random() * OFFLINE.length)]}"`]);
        },
    },
    affirmation: {
        usage: '.affirmation',
        async run(c) {
            const d = await getJSON('https://www.affirmations.dev/');
            return c.card('💖', 'Affirmation', [d.affirmation]);
        },
    },
    progjoke: {
        usage: '.progjoke',
        async run(c) {
            const d = await getJSON('https://v2.jokeapi.dev/joke/Programming?blacklistFlags=nsfw,racist,sexist,explicit');
            return c.card('💻', 'Programming joke', d.type === 'single' ? [d.joke] : [d.setup, '', `👉 ${d.delivery}`]);
        },
    },
    bored: {
        usage: '.bored',
        async run(c) {
            const d = await getJSON('https://bored-api.appbrewery.com/random');
            return c.card('🥱', 'Bored? try this', [d.activity, '', `🏷️ ${d.type} • 👥 ${d.participants}`]);
        },
    },
    dogimg: {
        usage: '.dogimg',
        run: img(async () => (await getJSON('https://dog.ceo/api/breeds/image/random')).message, '🐶', 'Random dog'),
    },
    catimg: {
        usage: '.catimg',
        run: img(async () => (await getJSON('https://api.thecatapi.com/v1/images/search'))[0].url, '🐱', 'Random cat'),
    },
    foximg: { usage: '.foximg', run: img(async () => (await getJSON('https://randomfox.ca/floof/')).image, '🦊', 'Random fox') },
    numberfact: {
        usage: '.numberfact [number]',
        async run(c) {
            const n = /^-?\d+$/.test(c.argv[0] || '') ? c.argv[0] : 'random';
            const r = await require('axios').get(`http://numbersapi.com/${n}`, { timeout: 15000 });
            return c.card('🔢', 'Number fact', [String(r.data)]);
        },
    },
    horoscope: {
        usage: '.horoscope <sign>  e.g. .horoscope leo',
        async run(c) {
            const s = (c.argv[0] || '').toLowerCase();
            if (!SIGNS.includes(s)) return c.usage(`.horoscope <sign>\nSigns: ${SIGNS.join(', ')}`);
            const d = await getJSON(`https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${s}&day=TODAY`);
            return c.card('🔮', `${s.toUpperCase()} • daily`, [d?.data?.horoscope_data || 'No data right now.']);
        },
    },
    tarot: {
        usage: '.tarot',
        async run(c) {
            const d = await getJSON('https://tarotapi.dev/api/v1/cards/random?n=3');
            const pos = ['🕰️ Past', '⏳ Present', '🔮 Future'];
            return c.card(
                '🃏',
                'Tarot reading',
                (d.cards || []).flatMap((k, i) => [`${pos[i]}: *${k.name}*`, `   ${(k.meaning_up || '').slice(0, 160)}`, ''])
            );
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Fun', ...cmd }));
