const axios = require('axios');
const api = require('../../lib/api');
const ui = require('../../lib/ui');
const ai = require('../../lib/ai');
const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'apitest',
        alias: ['testapi', 'apis'],
        category: 'Owner',
        owner: true,
        desc: 'Test all AI + download APIs',
        use: '.apitest',
        filename: __filename,
    },
    async (_sock, _message, c) => {
        await c.reply('🧪 Testing every API from this server… (~1 min, run in small batches)');
        const dl = [
            ['Keith  · ytmp3', () => api.extraSongDownload({ name: 'Keith', url: 'https://apis-keith.vercel.app/download/dlmp3?url={url}', path: 'result.downloadUrl' }, SAMPLE)],
            ['yt-dlp · local', async () => { const b = api.findYtdlp(true) || (await api.ensureYtdlp()); if (!b) throw new Error('not installed'); }],
            ['Yupra   · ytmp3', () => api.getYupraDownloadByUrl(SAMPLE)],
            ['Okatsu  · ytmp3', () => api.getOkatsuDownloadByUrl(SAMPLE)],
            ['Izumi   · ytmp3', () => api.getIzumiDownloadByUrl(SAMPLE)],
            ['Elite   · ytmp3', () => api.getEliteProTechDownloadByUrl(SAMPLE)],
            ['Gifted  · ytmp3', () => api.giftedSongDownload(SAMPLE)],
            ['Prexzy  · ytmp3', () => api.prexzySongDownload(SAMPLE)],
            ['Media   · ytmp3', () => api.mediaSongDownload(SAMPLE, 1)],
            ['Prince  · ytmp3', () => api.princeSongDownload(SAMPLE, 1)],
            ['Hector  · ytmp3', () => api.hectorSongDownload(SAMPLE, 1)],
            ['Media   · ytmp4', () => api.mediaVideoDownload(SAMPLE, '360p')],
            ['Prince  · ytmp4', () => api.princeVideoDownload(SAMPLE, '360')],
            ['Hector  · ytmp4', () => api.hectorVideoDownload(SAMPLE, '360')],
            ['Elite   · twitter', () => api.getTwitterElite('https://x.com/NASA/status/1')],
            ['Prince  · twitter', () => api.getTwitterPrince('https://x.com/NASA/status/1')],
        ];
        const runBatches = async (items, size, worker) => {
            const out = [];
            for (let i = 0; i < items.length; i += size) {
                out.push(...(await Promise.all(items.slice(i, i + size).map(worker))));
            }
            return out;
        };
        const aiRes = await ai.testAll();
        const dlRes = await runBatches(dl, 3, async ([n, f]) => {
            try {
                await lim(Promise.resolve().then(f), 45000);
                return [n, true, 'ok'];
            } catch (e) {
                return [n, false, why(e)];
            }
        });
        const row = ([n, ok, note]) => `${ok ? '✅' : '❌'} ${n} — ${note}`;
        const lines = [
            '*AI (chatbot / .ai)*',
            ...aiRes.sort().map(row),
            '',
            '*Downloads*',
            ...dlRes.map(row),
            '',
            '_Twitter rows use a dummy tweet: "no media" there still means the API is reachable._',
            '_AI tip: put a free Groq key in settings.js (groqApiKey) — it makes the chatbot reliable._',
        ];
        return c.card('🧪', 'API test', lines);
    }
);

const SAMPLE = 'https://youtu.be/dQw4w9WgXcQ';
const lim = (p, ms = 20000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
const why = (e) => (e?.response?.status ? `HTTP ${e.response.status}` : String(e?.message || e).slice(0, 45));
