const axios = require('axios');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const MAX = 95 * 1024 * 1024;

const get = (url, o = {}) => axios.get(url, { timeout: 45000, headers: { 'User-Agent': UA, Accept: '*/*' }, ...o });
const buf = async (url, headers = {}) => {
    const r = await get(url, {
        responseType: 'arraybuffer',
        maxContentLength: MAX,
        maxBodyLength: MAX,
        headers: { 'User-Agent': UA, ...headers },
    });
    const b = Buffer.from(r.data);
    if (!b.length) throw new Error('empty file');
    return b;
};

function urlsIn(o, out = []) {
    if (!o) return out;
    if (typeof o === 'string') {
        if (/^https?:\/\//i.test(o)) out.push(o);
    } else if (Array.isArray(o)) o.forEach((x) => urlsIn(x, out));
    else if (typeof o === 'object') Object.values(o).forEach((x) => urlsIn(x, out));
    return out;
}
const isImg = (u) => /\.(jpe?g|png|webp)(\?|$)/i.test(u) || /pinimg\.com/i.test(u);
const isVid = (u) => /\.(mp4|mov|webm)(\?|$)/i.test(u);
const isAud = (u) => /\.(mp3|m4a|ogg|opus|wav)(\?|$)/i.test(u);

async function chain(name, providers, pick) {
    const errs = [];
    for (const [pn, fn] of providers) {
        try {
            const data = await fn();
            const hit = pick(data);
            if (hit && (!Array.isArray(hit) || hit.length)) return hit;
            errs.push(`${pn}: no result`);
        } catch (e) {
            errs.push(`${pn}: ${e.response?.status || e.code || e.message}`);
        }
    }
    console.log(`[${name}] all providers failed → ${errs.join(' | ')}`);
    throw new Error('All sources failed right now. Try again later.');
}
const J = (url) => async () => (await get(url)).data;
const enc = encodeURIComponent;

const needUrl = (c, re, usage) => {
    const u = (String(c.args).match(/https?:\/\/\S+/) || [])[0];
    if (!u || (re && !re.test(u))) {
        c.usage(usage);
        return null;
    }
    return u;
};
const wrap = (fn) => async (c) => {
    await c.react('⏳');
    try {
        await fn(c);
        await c.react('✅');
    } catch (e) {
        await c.react('❌');
        await c.card('❌', 'Failed', [String(e.message || e).slice(0, 200)]);
    }
};

module.exports = [
    {
        name: 'gitdl',
        category: 'Downloader',
        desc: 'Download a GitHub repo as a zip',
        usage: '.gitdl https://github.com/user/repo',
        run: wrap(async (c) => {
            const u = needUrl(c, /github\.com\/[^/\s]+\/[^/\s]+/i, '.gitdl https://github.com/user/repo');
            if (!u) return;
            const m = u.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
            const repo = m[2].replace(/\.git$/i, '');
            const b = await buf(`https://api.github.com/repos/${m[1]}/${repo}/zipball`, { Accept: 'application/vnd.github+json' });
            await c.send({ document: b, mimetype: 'application/zip', fileName: `${repo}.zip`, caption: `📦 ${m[1]}/${repo}` });
        }),
    },
    {
        name: 'ttaudio',
        aliases: ['tiktokaudio', 'tta'],
        category: 'Downloader',
        desc: 'Get the sound of a TikTok as mp3',
        usage: '.ttaudio <tiktok link>',
        run: wrap(async (c) => {
            const u = needUrl(c, /tiktok\.com|vt\.tiktok/i, '.ttaudio https://vm.tiktok.com/...');
            if (!u) return;
            const a = await chain('ttaudio', [['tikwm', J(`https://www.tikwm.com/api/?url=${enc(u)}`)]], (d) => d?.data?.music);
            await c.send({ audio: await buf(a), mimetype: 'audio/mpeg', ptt: false });
        }),
    },
    {
        name: 'tiktokphoto',
        aliases: ['ttphoto', 'ttimg'],
        category: 'Downloader',
        desc: 'Download photos from a TikTok slideshow',
        usage: '.tiktokphoto <tiktok link>',
        run: wrap(async (c) => {
            const u = needUrl(c, /tiktok\.com|vt\.tiktok/i, '.tiktokphoto https://vm.tiktok.com/...');
            if (!u) return;
            const imgs = await chain('tiktokphoto', [['tikwm', J(`https://www.tikwm.com/api/?url=${enc(u)}`)]], (d) => d?.data?.images);
            for (const i of imgs.slice(0, 10)) await c.send({ image: await buf(i) });
        }),
    },
    {
        name: 'pinterestdl',
        aliases: ['pindl'],
        category: 'Downloader',
        desc: 'Download a Pinterest pin',
        usage: '.pinterestdl <pin link>',
        run: wrap(async (c) => {
            const u = needUrl(c, /pinterest\.|pin\.it/i, '.pinterestdl https://pin.it/...');
            if (!u) return;
            const urls = await chain(
                'pinterestdl',
                [
                    [
                        'page',
                        async () => {
                            const r = await get(u, { maxRedirects: 5, headers: { 'User-Agent': UA, Accept: 'text/html' } });
                            const html = String(r.data || '');
                            const og = (n) =>
                                (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]+content=["']([^"']+)`, 'i')) || [])[1];
                            return { v: og('og:video') || og('twitter:player:stream'), i: og('og:image') };
                        },
                    ],
                    ['siputzx', J(`https://api.siputzx.my.id/api/d/pinterest?url=${enc(u)}`)],
                    ['gifted', J(`https://api.giftedtech.co.ke/api/download/pinterestdl?apikey=gifted&url=${enc(u)}`)],
                    ['vreden', J(`https://api.vreden.my.id/api/pinterestdl?url=${enc(u)}`)],
                ],
                (d) => {
                    if (d && (d.v || d.i) && !Array.isArray(d)) {
                        const dec = (x) => x && x.replace(/&amp;/g, '&');
                        const v = dec(d.v),
                            i = dec(d.i);
                        return v ? { v } : i ? { i } : null;
                    }
                    const all = urlsIn(d);
                    const v = all.find(isVid);
                    return v ? { v } : all.find(isImg) ? { i: all.find(isImg) } : null;
                }
            );
            await c.send(urls.v ? { video: { url: urls.v } } : { image: { url: urls.i } });
        }),
    },
];
