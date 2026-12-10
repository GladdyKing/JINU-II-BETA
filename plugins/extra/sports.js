const { getJSON } = require('../../lib/helpers');
const ui = require('../../lib/ui');
const settings = require('../../settings');

const BASE = () => String(settings.apixBase || 'https://apix.wolvarex.com').replace(/\/$/, '');
const KEY = () => settings.apixKey || 'wxa_d_test';
const CAT = 'Sports';

const ALIAS = {
    q: ['q', 'query', 'name', 'search'],
    id: ['id'],
    date: ['date', 'd'],
    country: ['country', 'c'],
    season: ['season', 's'],
    sport: ['sport'],
    round: ['round', 'r'],
};
function buildParams(input) {
    const p = { key: KEY() };
    for (const [k, v] of Object.entries(input)) {
        if (v === undefined || v === null || v === '') continue;
        for (const name of ALIAS[k] || [k]) p[name] = v;
    }
    return p;
}

async function call(path, input = {}) {
    const d = await getJSON(BASE() + path, { params: buildParams(input), retries: 1, timeout: 20000 });
    if (d && d.success === false) throw new Error(d.message || d.error || 'API returned success:false');
    return d;
}

function rows(d, depth = 0) {
    if (!d || depth > 4) return [];
    if (Array.isArray(d)) return d.length && typeof d[0] === 'object' ? d : [];
    if (typeof d !== 'object') return [];
    const pref = ['result', 'results', 'data', 'teams', 'players', 'player', 'events', 'event', 'leagues', 'countries', 'table', 'lineup', 'timeline', 'seasons', 'venues', 'tv', 'equipment', 'livescore'];
    for (const k of [...pref, ...Object.keys(d)]) {
        if (k in d) {
            const r = rows(d[k], depth + 1);
            if (r.length) return r;
        }
    }
    for (const k of ['result', 'data']) if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) return [d[k]];
    return [];
}

const f = (o, ...keys) => {
    for (const k of keys) if (o && o[k] !== undefined && o[k] !== null && String(o[k]).trim() !== '' && o[k] !== 'null') return String(o[k]).trim();
    return '';
};
const clip = (s, n = 220) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function eventLine(e) {
    const home = f(e, 'strHomeTeam', 'homeTeam', 'home');
    const away = f(e, 'strAwayTeam', 'awayTeam', 'away');
    const hs = f(e, 'intHomeScore', 'homeScore');
    const as = f(e, 'intAwayScore', 'awayScore');
    const when = [f(e, 'dateEvent', 'date'), f(e, 'strTime', 'time').slice(0, 5)].filter(Boolean).join(' ');
    const status = f(e, 'strStatus', 'status', 'strProgress');
    const lg = f(e, 'strLeague', 'league');
    if (home && away) {
        const score = hs !== '' && as !== '' ? `${hs}-${as}` : 'vs';
        return `${home} ${score} ${away} ` + [when && `· ${when}`, status && `· ${status}`, lg && `· ${lg}`].filter(Boolean).join(' ');
    }
    const title = f(e, 'strEvent', 'event', 'name', 'title');
    return title ? [title, when && `· ${when}`, lg && `· ${lg}`].filter(Boolean).join(' ') : '';
}

function line(o, i) {
    const ev = eventLine(o);
    if (ev) return `${i + 1}. ${ev}`;
    const team = f(o, 'strTeam');
    const player = f(o, 'strPlayer');
    const league = f(o, 'strLeague');
    const pos = f(o, 'intRank', 'rank');
    if (pos && team) {
        const bits = [
            ['P', f(o, 'intPlayed')],
            ['W', f(o, 'intWin')],
            ['D', f(o, 'intDraw')],
            ['L', f(o, 'intLoss')],
            ['GD', f(o, 'intGoalDifference')],
            ['Pts', f(o, 'intPoints')],
        ]
            .filter(([, v]) => v !== '')
            .map(([k, v]) => `${k}:${v}`)
            .join(' ');
        return `${pos}. ${team} — ${bits}`;
    }
    if (player) return `${i + 1}. ${player}` + [f(o, 'strPosition'), f(o, 'strTeam'), f(o, 'strNationality')].filter(Boolean).map((x) => ` · ${x}`).join('');
    if (team) return `${i + 1}. ${team}` + [f(o, 'strLeague'), f(o, 'strCountry'), f(o, 'idTeam') && `id ${f(o, 'idTeam')}`].filter(Boolean).map((x) => ` · ${x}`).join('');
    if (league) return `${i + 1}. ${league}` + [f(o, 'strSport'), f(o, 'strCountry'), f(o, 'idLeague') && `id ${f(o, 'idLeague')}`].filter(Boolean).map((x) => ` · ${x}`).join('');
    const name = f(o, 'strVenue', 'strSeason', 'strCountry', 'name', 'title', 'strEquipment');
    if (name) return `${i + 1}. ${name}`;
    const pairs = Object.entries(o)
        .filter(([, v]) => v !== null && typeof v !== 'object' && String(v).trim() !== '')
        .slice(0, 4)
        .map(([k, v]) => `${k}: ${clip(String(v), 60)}`);
    return `${i + 1}. ${pairs.join(' · ')}`;
}

function detail(o) {
    const keys = [
        ['strTeam', 'Team'], ['strPlayer', 'Player'], ['strLeague', 'League'], ['strEvent', 'Event'], ['strVenue', 'Venue'],
        ['strSport', 'Sport'], ['strCountry', 'Country'], ['strNationality', 'Nationality'], ['strPosition', 'Position'],
        ['strTeamAlternate', 'Also known as'], ['intFormedYear', 'Founded'], ['strStadium', 'Stadium'], ['intStadiumCapacity', 'Capacity'],
        ['strStadiumLocation', 'Location'], ['strManager', 'Manager'], ['dateBorn', 'Born'], ['strHeight', 'Height'], ['strWeight', 'Weight'],
        ['strNumber', 'Number'], ['strSigning', 'Signing'], ['strWage', 'Wage'], ['dateEvent', 'Date'], ['strStatus', 'Status'],
        ['strWebsite', 'Website'], ['strCapacity', 'Capacity'], ['strCity', 'City'],
    ];
    const seen = new Set();
    const out = [];
    for (const [k, label] of keys) {
        const v = f(o, k);
        if (v && !seen.has(label)) {
            seen.add(label);
            out.push(`*${label}:* ${clip(v, 120)}`);
        }
    }
    const desc = f(o, 'strDescriptionEN', 'strDescription', 'description');
    if (desc) out.push('', clip(desc, 450));
    if (!out.length) return [line(o, 0)];
    return out;
}

async function reply(c, icon, title, d, { max = 15, asDetail = false } = {}) {
    const list = rows(d);
    if (!list.length) return c.reply(ui.card(icon, title, ['Nothing found.']));
    const lines = asDetail ? detail(list[0]) : list.slice(0, max).map(line).filter(Boolean);
    const extra = !asDetail && list.length > max ? [``, `_+${list.length - max} more_`] : [];
    return c.reply(ui.card(icon, title, [...lines, ...extra]));
}

async function resolveId(kind, text) {
    if (/^\d+$/.test(text)) return text;
    const map = { team: ['/api/sports/search/team', 'idTeam'], league: ['/api/sports/search/league', 'idLeague'], player: ['/api/sports/search/player', 'idPlayer'] };
    const [path, key] = map[kind];
    const first = rows(await call(path, { q: text }))[0];
    const id = first && f(first, key, 'id');
    if (!id) throw new Error(`${kind} "${text}" not found`);
    return id;
}

const wrap = (fn) =>
    async function (c) {
        try {
            await fn(c);
        } catch (e) {
            const msg = e?.response?.status ? `HTTP ${e.response.status}` : e?.message || String(e);
            console.error('[sports]', c.command, msg);
            await c.reply(ui.error(`Sports lookup failed: ${msg}`));
        }
    };

const need = (c, usage) => {
    if (c.text) return false;
    c.usage(usage);
    return true;
};

const cmd = (name, usage, run, aliases = []) => ({ name, aliases, category: CAT, usage, run: wrap(run) });

module.exports = [
    cmd('sportslive', '.sportslive', async (c) => reply(c, '🔴', 'Live scores', await call('/api/sports/live'), { max: 25 }), ['livesports']),

    cmd('spteam', '.spteam <team name>', async (c) => {
        if (need(c, '.spteam Arsenal')) return;
        await reply(c, '🛡️', 'Team', await call('/api/sports/search/team', { q: c.text }), { asDetail: true });
    }, ['teaminfo']),

    cmd('spplayer', '.spplayer <player name>', async (c) => {
        if (need(c, '.spplayer Bukayo Saka')) return;
        await reply(c, '🏃', 'Player', await call('/api/sports/search/player', { q: c.text }), { asDetail: true });
    }, ['playerinfo']),

    cmd('spleague', '.spleague <league name>', async (c) => {
        if (need(c, '.spleague English Premier League')) return;
        await reply(c, '🏟️', 'League', await call('/api/sports/search/league', { q: c.text }), { asDetail: true });
    }, ['leagueinfo']),

    cmd('spleagues', '.spleagues [country]', async (c) => {
        const d = c.text ? await call('/api/sports/leagues/country', { country: c.text }) : await call('/api/sports/leagues');
        await reply(c, '📋', c.text ? `Leagues in ${c.text}` : 'Leagues', d, { max: 30 });
    }, ['leaguelist']),

    cmd('sptable', '.sptable <league name or id> [season]', async (c) => {
        if (need(c, '.sptable 4328 2025-2026')) return;
        const season = c.argv.length > 1 && /^\d{4}(-\d{4})?$/.test(c.argv[c.argv.length - 1]) ? c.argv.pop() : '';
        const id = await resolveId('league', c.argv.join(' '));
        await reply(c, '🏆', 'League table', await call('/api/sports/league/table', { id, season }), { max: 25 });
    }, ['leaguetable']),

    cmd('spseasons', '.spseasons <league name or id>', async (c) => {
        if (need(c, '.spseasons 4328')) return;
        const id = await resolveId('league', c.text);
        await reply(c, '🗓️', 'Seasons', await call('/api/sports/league/seasons', { id }), { max: 30 });
    }),

    cmd('spleagueteams', '.spleagueteams <league name or id>', async (c) => {
        if (need(c, '.spleagueteams 4328')) return;
        const id = await resolveId('league', c.text);
        await reply(c, '🛡️', 'Teams in league', await call('/api/sports/league/teams', { id }), { max: 30 });
    }),

    cmd('spnext', '.spnext <team name or id>', async (c) => {
        if (need(c, '.spnext Arsenal')) return;
        const id = await resolveId('team', c.text);
        await reply(c, '📅', 'Next matches', await call('/api/sports/team/next', { id }));
    }, ['nextmatch']),

    cmd('splast', '.splast <team name or id>', async (c) => {
        if (need(c, '.splast Arsenal')) return;
        const id = await resolveId('team', c.text);
        await reply(c, '✅', 'Last results', await call('/api/sports/team/last', { id }));
    }, ['lastmatch']),

    cmd('spsquad', '.spsquad <team name or id>', async (c) => {
        if (need(c, '.spsquad Arsenal')) return;
        const id = await resolveId('team', c.text);
        await reply(c, '👥', 'Squad', await call('/api/sports/team/players', { id }), { max: 40 });
    }, ['squadlist']),

    cmd('spkits', '.spkits <team name or id>', async (c) => {
        if (need(c, '.spkits Arsenal')) return;
        const id = await resolveId('team', c.text);
        await reply(c, '👕', 'Kits', await call('/api/sports/team/equipment', { id }));
    }),

    cmd('spday', '.spday [YYYY-MM-DD] [sport]', async (c) => {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(c.argv[0] || '') ? c.argv.shift() : new Date().toISOString().slice(0, 10);
        const sport = c.argv.join(' ');
        await reply(c, '📆', `Events on ${date}`, await call('/api/sports/events/day', { date, sport }), { max: 25 });
    }, ['eventsday']),

    cmd('spround', '.spround <league id> <round> [season]', async (c) => {
        const [id, round, season] = c.argv;
        if (!id || !round) return c.usage('.spround 4328 10 2025-2026');
        await reply(c, '🔁', `Round ${round}`, await call('/api/sports/events/round', { id, round, season }), { max: 25 });
    }),

    cmd('spcountry', '.spcountry <country>', async (c) => {
        if (need(c, '.spcountry England')) return;
        await reply(c, '🌍', `Teams in ${c.text}`, await call('/api/sports/teams/country', { country: c.text }), { max: 30 });
    }),

    cmd('spevent', '.spevent <event id>', async (c) => {
        if (need(c, '.spevent 2052711')) return;
        await reply(c, '⚽', 'Match details', await call('/api/sports/event/details', { id: c.argv[0] }), { asDetail: true });
    }, ['matchinfo']),

    cmd('splineup', '.splineup <event id>', async (c) => {
        if (need(c, '.splineup 2052711')) return;
        await reply(c, '📋', 'Lineup', await call('/api/sports/event/lineup', { id: c.argv[0] }), { max: 40 });
    }),

    cmd('spstats', '.spstats <event id>', async (c) => {
        if (need(c, '.spstats 2052711')) return;
        const list = rows(await call('/api/sports/event/stats', { id: c.argv[0] }));
        const lines = list.slice(0, 30).map((s) => {
            const name = f(s, 'strStat', 'stat', 'name');
            return name ? `${name}: ${f(s, 'intHome', 'home')} - ${f(s, 'intAway', 'away')}` : '';
        }).filter(Boolean);
        await c.reply(ui.card('📊', 'Match stats', lines.length ? lines : list.slice(0, 20).map(line)));
    }),

    cmd('sphighlights', '.sphighlights <event id>', async (c) => {
        if (need(c, '.sphighlights 2052711')) return;
        const list = rows(await call('/api/sports/event/highlights', { id: c.argv[0] }));
        const lines = list.slice(0, 5).map((h, i) => `${i + 1}. ${f(h, 'strEvent', 'title', 'name') || 'Highlight'}\n   ${f(h, 'strVideo', 'video', 'url', 'link')}`);
        await c.reply(ui.card('🎬', 'Highlights', lines.length ? lines : ['No highlights found.']));
    }),

    cmd('spvenue', '.spvenue <venue id>', async (c) => {
        if (need(c, '.spvenue 16163')) return;
        await reply(c, '🏟️', 'Venue', await call('/api/sports/venue', { id: c.argv[0] }), { asDetail: true });
    }),
];
