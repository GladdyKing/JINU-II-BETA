const { getJSON, getText, enc, num, pick } = require('../../lib/helpers');
const cheerio = require('cheerio');

const strip = (s = '', n = 600) =>
    String(s)
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n);

const _m = {
    country: {
        usage: '.country <name>',
        async run(c) {
            if (!c.args) return c.usage(this.usage);
            let d;
            try {
                d = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${enc(c.args)}`, {
                    headers: { 'User-Agent': 'JINU-II-BETA-Bot/2.0 (https://github.com/GladdyKing/JINU-II-BETA)' },
                });
            } catch (e) {
                if (e.response?.status === 404) return c.reply('❌ Country not found.');
                if (e.response?.status === 429) return c.reply('⏳ Wikipedia is busy, try again in a minute.');
                throw e;
            }
            return c.reply(require('../../lib/ui').card('🌍', d.title, [strip(d.extract, 900)]));
        },
    },
    crypto: {
        usage: '.crypto <coin>  e.g. .crypto bitcoin',
        async run(c) {
            const q = (c.args || 'bitcoin').toLowerCase();
            const s = await getJSON(`https://api.coingecko.com/api/v3/search?query=${enc(q)}`);
            const coin = s?.coins?.[0];
            if (!coin) return c.reply('❌ Coin not found.');
            const d = await getJSON(
                `https://api.coingecko.com/api/v3/coins/${coin.id}?localization=false&tickers=false&community_data=false&developer_data=false`
            );
            const m = d.market_data;
            const ch = m.price_change_percentage_24h;
            return c.card('🪙', `${d.name} (${d.symbol.toUpperCase()})`, [
                `💵 Price: $${num(m.current_price.usd, 6)}`,
                `${ch >= 0 ? '📈' : '📉'} 24h: ${num(ch)}%`,
                `🏦 Market cap: $${num(m.market_cap.usd, 0)}`,
                `🔝 24h high: $${num(m.high_24h.usd, 6)}`,
                `🔻 24h low: $${num(m.low_24h.usd, 6)}`,
                `🏅 Rank: #${d.market_cap_rank || '—'}`,
            ]);
        },
    },
    currency: {
        usage: '.currency <amount> <from> <to>  e.g. .currency 100 usd zar',
        async run(c) {
            const [a, f, t] = c.argv;
            const amt = parseFloat(a);
            if (!amt || !f || !t) return c.usage(this.usage);
            const d = await getJSON(`https://open.er-api.com/v6/latest/${f.toUpperCase()}`);
            const rate = d?.rates?.[t.toUpperCase()];
            if (!rate) return c.reply('❌ Unknown currency code.');
            return c.card('💱', 'Currency', [
                `${num(amt)} ${f.toUpperCase()} = *${num(amt * rate)} ${t.toUpperCase()}*`,
                `📊 Rate: 1 ${f.toUpperCase()} = ${num(rate, 6)} ${t.toUpperCase()}`,
            ]);
        },
    },
    pokemon: {
        usage: '.pokemon <name|id>',
        async run(c) {
            if (!c.args) return c.usage(this.usage);
            const d = await getJSON(`https://pokeapi.co/api/v2/pokemon/${enc(c.args.toLowerCase())}`);
            const st = Object.fromEntries(d.stats.map((s) => [s.stat.name, s.base_stat]));
            return c.send({
                image: { url: d.sprites.other?.['official-artwork']?.front_default || d.sprites.front_default },
                caption: require('../../lib/ui').card('🎮', `#${d.id} ${d.name.toUpperCase()}`, [
                    `🧬 Type: ${d.types.map((t) => t.type.name).join(', ')}`,
                    `📏 Height: ${d.height / 10} m | ⚖️ Weight: ${d.weight / 10} kg`,
                    `✨ Abilities: ${d.abilities.map((a) => a.ability.name).join(', ')}`,
                    '',
                    `❤️ HP ${st.hp} | ⚔️ ATK ${st.attack} | 🛡️ DEF ${st['defense']}`,
                    `💥 SpA ${st['special-attack']} | 🔰 SpD ${st['special-defense']} | 💨 SPD ${st.speed}`,
                ]),
            });
        },
    },
    animeinfo: {
        usage: '.animeinfo <title>',
        async run(c) {
            if (!c.args) return c.usage(this.usage);
            const d = await getJSON(`https://kitsu.io/api/edge/anime?filter[text]=${enc(c.args)}&page[limit]=1`, {
                headers: { Accept: 'application/vnd.api+json' },
            });
            const a = d?.data?.[0]?.attributes;
            if (!a) return c.reply('❌ Anime not found.');
            return c.reply(
                require('../../lib/ui').card('🌸', a.canonicalTitle, [
                    `📺 Type: ${a.subtype} | Eps: ${a.episodeCount || '?'}`,
                    `⭐ Score: ${a.averageRating || '—'}`,
                    `📡 Status: ${a.status}`,
                    '',
                    strip(a.synopsis, 500),
                ])
            );
        },
    },
    book: {
        usage: '.book <title>',
        async run(c) {
            if (!c.args) return c.usage(this.usage);
            const d = await getJSON(`https://openlibrary.org/search.json?q=${enc(c.args)}&limit=1`);
            const b = d?.docs?.[0];
            if (!b) return c.reply('❌ Book not found.');
            const cover = b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg` : null;
            const text = require('../../lib/ui').card('📚', b.title, [
                `✍️ Author: ${(b.author_name || []).slice(0, 3).join(', ') || '—'}`,
                `📅 First published: ${b.first_publish_year || '—'}`,
                `📄 Pages: ${b.number_of_pages_median || '—'}`,
                `🏷️ Subjects: ${(b.subject || []).slice(0, 4).join(', ') || '—'}`,
                `🔗 https://openlibrary.org${b.key}`,
            ]);
            return cover ? c.send({ image: { url: cover }, caption: text }) : c.reply(text);
        },
    },
    meal: {
        usage: '.meal [name]  (random if empty)',
        async run(c) {
            const d = await getJSON(
                c.args
                    ? `https://www.themealdb.com/api/json/v1/1/search.php?s=${enc(c.args)}`
                    : 'https://www.themealdb.com/api/json/v1/1/random.php'
            );
            const m = d?.meals?.[0];
            if (!m) return c.reply('❌ Meal not found.');
            const ing = [];
            for (let i = 1; i <= 20; i++)
                if (m[`strIngredient${i}`]) ing.push(`${m[`strMeasure${i}`] || ''} ${m[`strIngredient${i}`]}`.trim());
            return c.send({
                image: { url: m.strMealThumb },
                caption: require('../../lib/ui').card('🍽️', m.strMeal, [
                    `🌍 ${m.strArea} • ${m.strCategory}`,
                    '',
                    '🧂 *Ingredients*',
                    ...ing.map((i) => `• ${i}`),
                    '',
                    strip(m.strInstructions, 700),
                    m.strYoutube ? `▶️ ${m.strYoutube}` : '',
                ]),
            });
        },
    },
    cocktail: {
        usage: '.cocktail [name]  (random if empty)',
        async run(c) {
            const d = await getJSON(
                c.args
                    ? `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${enc(c.args)}`
                    : 'https://www.thecocktaildb.com/api/json/v1/1/random.php'
            );
            const m = d?.drinks?.[0];
            if (!m) return c.reply('❌ Cocktail not found.');
            const ing = [];
            for (let i = 1; i <= 15; i++)
                if (m[`strIngredient${i}`]) ing.push(`${m[`strMeasure${i}`] || ''} ${m[`strIngredient${i}`]}`.trim());
            return c.send({
                image: { url: m.strDrinkThumb },
                caption: require('../../lib/ui').card('🍹', m.strDrink, [
                    `🥃 ${m.strCategory} • ${m.strAlcoholic}`,
                    `🍸 Glass: ${m.strGlass}`,
                    '',
                    '🧂 *Ingredients*',
                    ...ing.map((i) => `• ${i}`),
                    '',
                    strip(m.strInstructions, 500),
                ]),
            });
        },
    },
    apod: {
        usage: '.apod',
        async run(c) {
            const d = await getJSON('https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY');
            const cap = require('../../lib/ui').card('🔭', d.title, [
                `📅 ${d.date}`,
                '',
                strip(d.explanation, 700),
                d.copyright ? `© ${d.copyright.trim()}` : '',
            ]);
            return d.media_type === 'image' ? c.send({ image: { url: d.hdurl || d.url }, caption: cap }) : c.reply(cap + `\n${d.url}`);
        },
    },
    iss: {
        usage: '.iss',
        async run(c) {
            const d = await getJSON('https://api.wheretheiss.at/v1/satellites/25544');
            return c.card('🛰️', 'International space station', [
                `📍 Lat: ${num(d.latitude, 4)} | Lon: ${num(d.longitude, 4)}`,
                `🛫 Altitude: ${num(d.altitude)} km`,
                `💨 Speed: ${num(d.velocity, 0)} km/h`,
                `☀️ Visibility: ${d.visibility}`,
                `🗺️ https://maps.google.com/?q=${d.latitude},${d.longitude}`,
            ]);
        },
    },
    hackernews: {
        usage: '.hackernews',
        async run(c) {
            const ids = (await getJSON('https://hacker-news.firebaseio.com/v0/topstories.json')).slice(0, 8);
            const items = await Promise.all(ids.map((i) => getJSON(`https://hacker-news.firebaseio.com/v0/item/${i}.json`)));
            return c.card(
                '📰',
                'Hacker news • top',
                items.flatMap((x, i) => [
                    `${i + 1}. *${x.title}*`,
                    `   ⬆️ ${x.score} • 💬 ${x.descendants || 0}`,
                    `   ${x.url || 'https://news.ycombinator.com/item?id=' + x.id}`,
                ])
            );
        },
    },
    npm: {
        usage: '.npm <package>',
        async run(c) {
            if (!c.argv[0]) return c.usage(this.usage);
            const d = await getJSON(`https://registry.npmjs.org/${enc(c.argv[0])}`);
            const latest = d['dist-tags']?.latest,
                v = d.versions?.[latest] || {};
            let dl = '—';
            try {
                dl = num((await getJSON(`https://api.npmjs.org/downloads/point/last-week/${enc(c.argv[0])}`)).downloads, 0);
            } catch {}
            return c.card('📦', `${d.name}@${latest}`, [
                strip(d.description, 200),
                `👤 Author: ${v.author?.name || d.author?.name || '—'}`,
                `📜 License: ${v.license || d.license || '—'}`,
                `⬇️ Weekly downloads: ${dl}`,
                `🔗 https://www.npmjs.com/package/${d.name}`,
                '',
                `📥 npm i ${d.name}`,
            ]);
        },
    },
    pypi: {
        usage: '.pypi <package>',
        async run(c) {
            if (!c.argv[0]) return c.usage(this.usage);
            const d = await getJSON(`https://pypi.org/pypi/${enc(c.argv[0])}/json`);
            const i = d.info;
            return c.card('🐍', `${i.name} ${i.version}`, [
                strip(i.summary, 200),
                `👤 Author: ${i.author || '—'}`,
                `📜 License: ${i.license ? strip(i.license, 40) : '—'}`,
                `🐍 Python: ${i.requires_python || '—'}`,
                `🔗 ${i.package_url}`,
                '',
                `📥 pip install ${i.name}`,
            ]);
        },
    },
    ipinfo: {
        usage: '.ipinfo <ip|domain>',
        async run(c) {
            const d = await getJSON(`https://ipwho.is/${enc(c.argv[0] || '')}`);
            if (d.success === false) return c.reply('❌ ' + (d.message || 'Lookup failed'));
            return c.card('🌐', `Ip info • ${d.ip}`, [
                `🌍 ${d.flag?.emoji || ''} ${d.country}, ${d.region}, ${d.city}`,
                `📍 ${d.latitude}, ${d.longitude}`,
                `🏢 ISP: ${d.connection?.isp || '—'}`,
                `🏷️ Org: ${d.connection?.org || '—'}`,
                `🕒 TZ: ${d.timezone?.id || '—'}`,
                `📞 Calling code: +${d.calling_code}`,
            ]);
        },
    },
    holidays: {
        usage: '.holidays <country code> [year]  e.g. .holidays ZW 2026',
        async run(c) {
            const cc = (c.argv[0] || '').toUpperCase(),
                yr = c.argv[1] || new Date().getFullYear();
            if (!/^[A-Z]{2}$/.test(cc)) return c.usage(this.usage);
            const d = await getJSON(`https://date.nager.at/api/v3/PublicHolidays/${yr}/${cc}`);
            if (!Array.isArray(d) || !d.length) return c.reply('❌ No data for that country/year.');
            return c.card(
                '🎉',
                `Public holidays ${cc} ${yr}`,
                d.map((h) => `📅 ${h.date} — ${h.name}`)
            );
        },
    },
    whois: {
        usage: '.whois <domain>',
        async run(c) {
            const dom = (c.argv[0] || '').replace(/^https?:\/\//, '').split('/')[0];
            if (!dom) return c.usage(this.usage);
            const d = await getJSON(`https://rdap.org/domain/${enc(dom)}`);
            const ev = Object.fromEntries((d.events || []).map((e) => [e.eventAction, e.eventDate?.slice(0, 10)]));
            const reg = (d.entities || []).find((e) => (e.roles || []).includes('registrar'));
            const regName = reg?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3] || '—';
            return c.card('🔎', `Whois • ${d.ldhName || dom}`, [
                `🏢 Registrar: ${regName}`,
                `📅 Created: ${ev.registration || '—'}`,
                `🔄 Updated: ${ev['last changed'] || '—'}`,
                `⌛ Expires: ${ev.expiration || '—'}`,
                `📡 NS: ${(d.nameservers || []).map((n) => n.ldhName).join(', ') || '—'}`,
                `📌 Status: ${(d.status || []).join(', ')}`,
            ]);
        },
    },
};

module.exports = Object.entries(_m).map(([name, cmd]) => ({ name, category: 'Search & Info', ...cmd }));
