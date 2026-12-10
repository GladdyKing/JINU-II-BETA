const { getJSON, getJSONAny, enc, pick } = require('../../lib/helpers');

const _m = {
    prayer: {
        usage: '.prayer <city> [country]  e.g. .prayer Harare Zimbabwe',
        async run(c) {
            if (!c.argv.length) return c.usage(this.usage);
            const city = c.argv[0],
                country = c.argv.slice(1).join(' ') || '';
            const d = await getJSON(`https://api.aladhan.com/v1/timingsByCity?city=${enc(city)}&country=${enc(country)}&method=2`);
            const t = d?.data?.timings;
            if (!t) return c.reply('❌ City not found.');
            const h = d.data.date.hijri;
            return c.card('🕌', `Prayer times • ${city}`, [
                `📅 ${d.data.date.readable} | ${h.day} ${h.month.en} ${h.year} h`,
                '',
                `🌙 Fajr: ${t.Fajr}`,
                `🌅 Sunrise: ${t.Sunrise}`,
                `☀️ Dhuhr: ${t.Dhuhr}`,
                `🌤️ Asr: ${t.Asr}`,
                `🌇 Maghrib: ${t.Maghrib}`,
                `🌃 Isha: ${t.Isha}`,
            ]);
        },
    },
    hijri: {
        usage: '.hijri [DD-MM-YYYY]',
        async run(c) {
            const now = new Date();
            const date =
                c.argv[0] ||
                `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
            const d = await getJSON(`https://api.aladhan.com/v1/gToH/${date}`);
            const h = d?.data?.hijri;
            if (!h) return c.reply('❌ Invalid date. Use DD-MM-YYYY');
            return c.card('🌙', 'Hijri date', [
                `📅 Gregorian: ${date}`,
                `🕌 Hijri: ${h.day} ${h.month.en} (${h.month.ar}) ${h.year} AH`,
                `📆 Weekday: ${h.weekday.en}`,
            ]);
        },
    },
    ayah: {
        usage: '.ayah [surah:ayah]  e.g. .ayah 2:255  (random if empty)',
        async run(c) {
            const ref = c.argv[0] && /^\d+:\d+$/.test(c.argv[0]) ? c.argv[0] : String(1 + Math.floor(Math.random() * 6236));
            const d = await getJSON(`https://api.alquran.cloud/v1/ayah/${ref}/editions/quran-uthmani,en.asad`);
            const [ar, en] = d?.data || [];
            if (!ar) return c.reply('❌ Ayah not found.');
            return c.card('📖', `${ar.surah.englishName} ${ar.surah.number}:${ar.numberInSurah}`, [ar.text, '', `_${en.text}_`]);
        },
    },
    bible: {
        usage: '.bible [verse]  e.g. .bible John 3:16  (random if empty)',
        async run(c) {
            let ref =
                (c.args || '').trim() ||
                pick([
                    'John 3:16',
                    'Psalm 23:1',
                    'Philippians 4:13',
                    'Proverbs 3:5-6',
                    'Isaiah 41:10',
                    'Romans 8:28',
                    'Jeremiah 29:11',
                    'Matthew 11:28',
                ]);
            if (!/\d/.test(ref)) ref += ' 1';

            let d = null;
            try {
                d = await getJSONAny([`https://bible-api.com/${enc(ref)}`]);
            } catch (_) {}
            if (d?.text) return c.card('✝️', d.reference, [d.text.trim(), '', `_${d.translation_name || 'WEB'}_`]);

            try {
                const alt = await getJSONAny([`https://labs.bible.org/api/?passage=${enc(ref)}&type=json`]);
                if (Array.isArray(alt) && alt.length) {
                    const clean = (t) =>
                        String(t)
                            .replace(/<[^>]+>/g, '')
                            .trim();
                    const first = alt[0],
                        last = alt[alt.length - 1];
                    const head =
                        alt.length > 1 && first.chapter === last.chapter
                            ? `${first.bookname} ${first.chapter}:${first.verse}-${last.verse}`
                            : `${first.bookname} ${first.chapter}:${first.verse}`;
                    const body = alt
                        .slice(0, 12)
                        .map((v) => `${v.verse}. ${clean(v.text)}`)
                        .join('\n');
                    return c.card('✝️', head, [body, '', '_NET_']);
                }
            } catch (_) {}

            if (d === null) return c.reply('❌ Bible service is unreachable from this server right now. Try again in a moment.');
            return c.reply('❌ Verse not found. Try e.g. .bible John 3:16');
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Islamic', ...cmd }));
