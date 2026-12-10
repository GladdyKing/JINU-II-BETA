const { getJSON, enc } = require('../../lib/helpers');
const ui = require('../../lib/ui');
const LEAGUES = {
    epl: 'eng.1',
    laliga: 'esp.1',
    seriea: 'ita.1',
    bundesliga: 'ger.1',
    ligue1: 'fra.1',
    ucl: 'uefa.champions',
    europa: 'uefa.europa',
    mls: 'usa.1',
    psl: 'rsa.1',
    afcon: 'caf.nations',
};
const ESPN = 'https://site.api.espn.com/apis';
const lg = (a) => LEAGUES[(a || 'epl').toLowerCase()];
const help = (c) => c.reply('Leagues: ' + Object.keys(LEAGUES).join(', '));
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10).replace(/-/g, '');

function matches(name, icon, title, state, from, to) {
    return {
        name,
        category: 'Football',
        usage: `.${name} [league]`,
        async run(c) {
            const code = lg(c.argv[0]);
            if (!code) return help(c);
            const url = `${ESPN}/site/v2/sports/soccer/${code}/scoreboard`;
            const urls = state === 'in' ? [url] : Array.from({ length: to - from + 1 }, (_, i) => `${url}?dates=${day(from + i)}`);
            const got = await Promise.allSettled(urls.map((u) => getJSON(u)));
            const ok = got.filter((r) => r.status === 'fulfilled');
            if (!ok.length) throw got[0].reason;
            const events = ok
                .flatMap((r) => r.value.events || [])
                .sort((x, y) => (new Date(x.date) - new Date(y.date)) * (state === 'post' ? -1 : 1));
            const rows = events
                .filter((e) => e.status.type.state === state)
                .slice(0, 20)
                .map((e) => {
                    const t = e.competitions[0].competitors,
                        h = t.find((x) => x.homeAway === 'home'),
                        a = t.find((x) => x.homeAway === 'away');
                    if (state === 'pre')
                        return `${h.team.displayName} vs ${a.team.displayName} — ${new Date(e.date).toLocaleString('en-GB', {
                            timeZone: 'Africa/Harare',
                            dateStyle: 'short',
                            timeStyle: 'short',
                        })}`;
                    return `${h.team.displayName} ${h.score}-${a.score} ${a.team.displayName} (${e.status.type.shortDetail})`;
                });
            return c.reply(ui.card(icon, title, rows.length ? rows : ['No matches found.']));
        },
    };
}

module.exports = [
    matches('livescore', '🔴', 'Live scores', 'in', -1, 0),
    matches('fixtures', '📅', 'Fixtures', 'pre', 0, 10),
    matches('results', '✅', 'Results', 'post', -10, 0),
    {
        name: 'standings',
        aliases: ['table'],
        category: 'Football',
        usage: '.standings [league]',
        async run(c) {
            const code = lg(c.argv[0]);
            if (!code) return help(c);
            const d = await getJSON(`${ESPN}/v2/sports/soccer/${code}/standings`);
            const rows = (d.children?.[0]?.standings?.entries || []).map((e, i) => {
                const s = (n) => e.stats.find((x) => x.name === n)?.value ?? 0;
                return `${i + 1}. ${e.team.displayName} — ${s('points')} pts (${s('gamesPlayed')} P)`;
            });
            return c.reply(ui.card('🏆', 'Standings', rows.length ? rows : ['No table available.']));
        },
    },
    {
        name: 'footballnews',
        category: 'Football',
        usage: '.footballnews [league]',
        async run(c) {
            const code = lg(c.argv[0]);
            if (!code) return help(c);
            const d = await getJSON(`${ESPN}/site/v2/sports/soccer/${code}/news`);
            return c.reply(
                ui.card(
                    '📰',
                    'Football news',
                    (d.articles || []).slice(0, 8).map((a) => `• ${a.headline}`)
                )
            );
        },
    },
    {
        name: 'team',
        category: 'Football',
        usage: '.team <name>',
        async run(c) {
            if (!c.args) return c.usage(this.usage || '.team <name>');
            const t = (await getJSON(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${enc(c.args)}`)).teams?.[0];
            if (!t) return c.reply('❌ Team not found.');
            return c.reply(
                ui.card('🛡️', t.strTeam, [
                    `League: ${t.strLeague}`,
                    `Stadium: ${t.strStadium}`,
                    `Founded: ${t.intFormedYear}`,
                    `Country: ${t.strCountry}`,
                ])
            );
        },
    },
    {
        name: 'player',
        category: 'Football',
        usage: '.player <name>',
        async run(c) {
            if (!c.args) return c.usage('.player <name>');
            const p = (await getJSON(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${enc(c.args)}`)).player?.[0];
            if (!p) return c.reply('❌ Player not found.');
            return c.reply(
                ui.card('⚽', p.strPlayer, [
                    `Team: ${p.strTeam}`,
                    `Position: ${p.strPosition}`,
                    `Nationality: ${p.strNationality}`,
                    `Born: ${p.dateBorn}`,
                ])
            );
        },
    },
    { name: 'leagues', category: 'Football', usage: '.leagues', run: help },
];
