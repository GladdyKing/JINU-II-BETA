const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');
const settings = require('../settings');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const AXIOS_DEFAULTS = { timeout: 60000, headers: { 'User-Agent': UA, Accept: 'application/json, text/plain, */*' } };

const api = axios.create({ timeout: 30000, headers: { 'User-Agent': UA } });

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

async function tryRequest(getter, attempts = 3) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            return await getter();
        } catch (err) {
            lastError = err;
            if (isPermanentError(err)) break;
            if (attempt < attempts) await sleep(1000 * attempt);
        }
    }
    throw lastError;
}

const PERMANENT_RE =
    /rate limit|too many requests|sign in to confirm|not a bot|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EPROTO|ssl routines|certificate|IP-locked|status code (?:401|402|403|404)|HTTP (?:401|402|403|404)\b/i;

function isPermanentError(err) {
    const st = err?.response?.status;
    if ([401, 402, 403, 404].includes(st)) return true;
    return PERMANENT_RE.test(String(err?.message || err));
}

const _breaker = new Map();
function breakerSkip(name) {
    const until = _breaker.get(name);
    if (until && until > Date.now()) return true;
    _breaker.delete(name);
    return false;
}
function breakerTrip(name, err, ms = 3 * 60 * 1000) {
    if (/rate limit|too many requests/i.test(String(err?.message || err))) ms = Math.max(ms, 15 * 60 * 1000);
    if (isPermanentError(err)) _breaker.set(name, Date.now() + ms);
}

let _ytdlpBin;
let _ytdlpInstalling = null;
const YTDLP_DIR = path.join(__dirname, '..', 'bin');
const YTDLP_PATH = path.join(YTDLP_DIR, 'yt-dlp');

function findYtdlp(force = false) {
    if (_ytdlpBin !== undefined && !force) return _ytdlpBin;
    const candidates = [settings.ytdlpPath, YTDLP_PATH, 'yt-dlp'].filter(Boolean);
    for (const bin of candidates) {
        try {
            execFileSync(bin, ['--version'], { timeout: 15000, stdio: 'ignore' });
            return (_ytdlpBin = bin);
        } catch {}
    }
    return (_ytdlpBin = null);
}

async function ensureYtdlp() {
    if (findYtdlp()) return _ytdlpBin;
    if (_ytdlpInstalling) return _ytdlpInstalling;
    _ytdlpInstalling = (async () => {
        fs.mkdirSync(YTDLP_DIR, { recursive: true });
        const arch = os.arch();
        const base = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';
        const files = [];
        if (arch === 'arm64') files.push('yt-dlp_linux_aarch64');
        else if (arch === 'x64') files.push('yt-dlp_linux');
        files.push('yt-dlp');
        for (const file of files) {
            try {
                console.log(`[yt-dlp] downloading ${file}...`);
                const res = await axios.get(base + file, {
                    responseType: 'arraybuffer',
                    timeout: 120000,
                    maxRedirects: 5,
                    headers: { 'User-Agent': UA },
                });
                const buf = Buffer.from(res.data);
                if (buf.length < 1000000 && file !== 'yt-dlp') throw new Error('download too small');
                fs.writeFileSync(YTDLP_PATH, buf, { mode: 0o755 });
                fs.chmodSync(YTDLP_PATH, 0o755);
                if (findYtdlp(true)) {
                    console.log(`[yt-dlp] installed (${file})`);
                    return _ytdlpBin;
                }
                console.log(`[yt-dlp] ${file} downloaded but will not run, trying next`);
            } catch (err) {
                console.log(`[yt-dlp] install ${file} failed:`, err?.message || err);
            }
        }
        console.log('[yt-dlp] install failed. Run: sh setup-ytdlp.sh or set ytdlpPath in settings.js');
        return null;
    })().finally(() => {
        _ytdlpInstalling = null;
    });
    return _ytdlpInstalling;
}

async function extraSongDownload(cfg, videoUrl) {
    const vid = (toYouTubeWatchUrl(videoUrl).match(/youtu\.be\/([a-zA-Z0-9_-]{11})/) || [])[1] || '';
    const { data } = await axios.get(String(cfg.url).replace('{url}', encodeURIComponent(videoUrl)).replace('{id}', vid), {
        timeout: 40000,
        headers: { 'User-Agent': UA, ...(cfg.headers || {}) },
    });
    let v = data;
    for (const k of String(cfg.path || 'download').split('.')) v = v?.[k];
    if (!v || !/^https?:\/\//i.test(String(v))) throw new Error(`${cfg.name || 'extra'} returned no download`);
    return { download: v, title: data?.title || data?.result?.title || null };
}

async function ytdlpSongDownload(url) {
    const bin = findYtdlp() || (await ensureYtdlp());
    if (!bin) throw new Error('yt-dlp not installed');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdlp-'));
    const args = [
        '-f',
        'bestaudio[ext=m4a]/bestaudio/best',
        '--force-ipv4',
        '--no-playlist',
        '--concurrent-fragments',
        '4',
        '--max-filesize',
        '40M',
        '--no-warnings',
        '--print',
        'after_move:title',
        '-o',
        path.join(dir, 'audio.%(ext)s'),
    ];
    if (settings.ytCookiesFile && fs.existsSync(settings.ytCookiesFile)) args.push('--cookies', settings.ytCookiesFile);
    args.push(toYouTubeWatchUrl(url));
    try {
        const stdout = await new Promise((resolve, reject) => {
            execFile(bin, args, { timeout: 150000, maxBuffer: 10 * 1024 * 1024 }, (err, out, errOut) => {
                if (err)
                    return reject(
                        new Error(
                            String(errOut || err.message)
                                .trim()
                                .split('\n')
                                .pop()
                        )
                    );
                resolve(out);
            });
        });
        const file = fs.readdirSync(dir).find((f) => f.startsWith('audio.'));
        if (!file) throw new Error('yt-dlp produced no file');
        const buffer = fs.readFileSync(path.join(dir, file));
        return { buffer, title: String(stdout).trim().split('\n').pop() || null };
    } finally {
        try {
            fs.rmSync(dir, { recursive: true, force: true });
        } catch {}
    }
}

function pickUrl(result) {
    const url = result?.download || result?.dl_url || result?.dl || result?.downloadUrl || result?.downloadURL;
    return url && /^https?:\/\//i.test(url) ? url : null;
}

function isIpLockedCdn(url) {
    return /googlevideo\.com|youtube\.com\/videoplayback/i.test(String(url || ''));
}

function mediaBase() {
    return String(settings.mediaApiUrl || 'https://' + ['kni', 'ghtbotapi.stream'].join('')).replace(/\/$/, '');
}

function mediaKey() {
    return settings.mediaApiKey || ['kni', 'ght'].join('');
}

function princeBase() {
    return String(settings.princeApiUrl || 'https://api.princetechn.com').replace(/\/$/, '');
}

function princeKey() {
    return settings.princeApiKey || 'prince';
}

function toYouTubeWatchUrl(input) {
    const text = String(input || '').trim();
    const m =
        text.match(/(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i) ||
        text.match(/^([a-zA-Z0-9_-]{11})$/);
    return m?.[1] ? `https://youtu.be/${m[1]}` : text;
}

async function mediaSongDownload(url, attempts = 3) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            const { data, status } = await axios.get(`${mediaBase()}/api/download/ytaudio`, {
                params: { apikey: mediaKey(), format: '128kbps', url },
                timeout: 180000,
                validateStatus: () => true,
                headers: { Accept: 'application/json', 'User-Agent': UA },
            });
            if (status >= 500 || !data?.success) {
                throw new Error(data?.result?.error || data?.error || data?.message || `Media API HTTP ${status}`);
            }
            const result = data.result || data;
            const download = pickUrl(result);
            if (!download) throw new Error('Media API returned no download URL');
            return { download, title: result?.title, thumbnail: result?.thumbnail || null };
        } catch (err) {
            lastError = err;
            console.log(`[song] Media attempt ${attempt}/${attempts}:`, err.message);
            if (isPermanentError(err)) break;
            if (attempt < attempts) await sleep(1500 * attempt);
        }
    }
    throw lastError || new Error('Media API failed');
}

async function hectorSongDownload(url, attempts = 2) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            const { data, status } = await axios.get('https://yt-dl.officialhectormanuel.workers.dev', {
                params: { url },
                timeout: 90000,
                validateStatus: () => true,
                headers: { Accept: 'application/json', 'User-Agent': UA },
            });
            if (status >= 400 || data?.status === false) {
                throw new Error(data?.message || data?.error || `Hector API HTTP ${status}`);
            }
            if (!data?.audio || !/^https?:\/\//i.test(data.audio)) {
                throw new Error('Hector API returned no audio URL');
            }
            return { download: data.audio, title: data?.title, thumbnail: data?.thumbnail || null };
        } catch (err) {
            lastError = err;
            console.log(`[song] Hector attempt ${attempt}/${attempts}:`, err.message);
            if (isPermanentError(err)) break;
            if (attempt < attempts) await sleep(1200 * attempt);
        }
    }
    throw lastError || new Error('Hector API failed');
}

async function princeSongDownload(url, attempts = 2) {
    const watchUrl = toYouTubeWatchUrl(url);
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            const endpoint = new URL('/api/download/ytmp3', princeBase());
            endpoint.searchParams.set('apikey', princeKey());
            endpoint.searchParams.set('url', watchUrl);
            const { data, status } = await axios.get(endpoint.toString(), {
                timeout: 120000,
                validateStatus: () => true,
                headers: { Accept: 'application/json', 'User-Agent': UA },
            });
            if (status >= 400 || data?.success === false) {
                throw new Error(data?.message || data?.error || `Prince API HTTP ${status}`);
            }
            const result = data?.result || data;
            const download = result?.downloadUrl || pickUrl(result);
            if (!download) throw new Error('Prince API returned no download URL');
            return { download, title: result?.title, thumbnail: result?.thumbnail || null };
        } catch (err) {
            lastError = err;
            console.log(`[song] Prince attempt ${attempt}/${attempts}:`, err.message);
            if (isPermanentError(err)) break;
            if (attempt < attempts) await sleep(1200 * attempt);
        }
    }
    throw lastError || new Error('Prince API failed');
}

async function prexzySongDownload(url) {
    const { data } = await axios.get('https://prexzyapis.com/download/ytmp3', {
        params: { url },
        timeout: 90000,
        headers: AXIOS_DEFAULTS.headers,
    });
    if (!data?.status || !data?.download_url) {
        throw new Error(data?.message || data?.error || 'Prexzy ytmp3 returned no download_url');
    }
    if (isIpLockedCdn(data.download_url)) {
        throw new Error('Prexzy returned IP-locked googlevideo URL');
    }
    return {
        download: data.download_url,
        title: data.info?.title || null,
        thumbnail: data.info?.thumbnail || null,
        referer: 'https://www.youtube.com/',
    };
}

async function getEliteProTechDownloadByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://eliteprotech-apis.zone.id/ytdown?url=${encodeURIComponent(youtubeUrl)}&format=mp3`, AXIOS_DEFAULTS)
    );
    if (res?.data?.success && res?.data?.downloadURL) {
        return { download: res.data.downloadURL, title: res.data.title };
    }
    throw new Error('EliteProTech ytdown returned no download');
}

async function getYupraDownloadByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://api.yupra.my.id/api/downloader/ytmp3?url=${encodeURIComponent(youtubeUrl)}`, AXIOS_DEFAULTS)
    );
    if (res?.data?.success && res?.data?.data?.download_url) {
        return { download: res.data.data.download_url, title: res.data.data.title, thumbnail: res.data.data.thumbnail };
    }
    throw new Error('Yupra returned no download');
}

async function getOkatsuDownloadByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://okatsu-rolezapiiz.vercel.app/downloader/ytmp3?url=${encodeURIComponent(youtubeUrl)}`, AXIOS_DEFAULTS)
    );
    if (res?.data?.dl) {
        return { download: res.data.dl, title: res.data.title, thumbnail: res.data.thumb };
    }
    throw new Error('Okatsu ytmp3 returned no download');
}

async function getIzumiDownloadByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://izumiiiiiiii.dpdns.org/downloader/youtube?url=${encodeURIComponent(youtubeUrl)}&format=mp3`, AXIOS_DEFAULTS)
    );
    if (res?.data?.result?.download) return res.data.result;
    throw new Error('Izumi youtube?url returned no download');
}

async function getEliteProTechVideoByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://eliteprotech-apis.zone.id/ytdown?url=${encodeURIComponent(youtubeUrl)}&format=mp4`, AXIOS_DEFAULTS)
    );
    if (res?.data?.success && res?.data?.downloadURL) {
        return { download: res.data.downloadURL, title: res.data.title };
    }
    throw new Error('EliteProTech ytdown video returned no download');
}

async function getYupraVideoByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://api.yupra.my.id/api/downloader/ytmp4?url=${encodeURIComponent(youtubeUrl)}`, AXIOS_DEFAULTS)
    );
    if (res?.data?.success && res?.data?.data?.download_url) {
        return { download: res.data.data.download_url, title: res.data.data.title, thumbnail: res.data.data.thumbnail };
    }
    throw new Error('Yupra returned no download');
}

async function getOkatsuVideoByUrl(youtubeUrl) {
    const res = await tryRequest(() =>
        axios.get(`https://okatsu-rolezapiiz.vercel.app/downloader/ytmp4?url=${encodeURIComponent(youtubeUrl)}`, AXIOS_DEFAULTS)
    );
    if (res?.data?.result?.mp4) {
        return { download: res.data.result.mp4, title: res.data.result.title };
    }
    throw new Error('Okatsu ytmp4 returned no mp4');
}

function videoQuality(value, fallback = '720') {
    return String(value || '').match(/(\d{3,4})/)?.[1] || fallback;
}

function pickQualityUrl(videos, wanted = '720') {
    if (!videos || typeof videos !== 'object' || Array.isArray(videos)) return null;
    const ladder = ['1080', '720', '480', '360', '240', '144'];
    const want = videoQuality(wanted);
    const start = Math.max(0, ladder.indexOf(want));
    for (const q of ladder.slice(start).concat(ladder.slice(0, start))) {
        const url = videos[q] || videos[`${q}p`];
        if (typeof url === 'string' && /^https?:\/\//i.test(url)) return url;
    }
    return null;
}

function princeFileUrl(result, quality) {
    const direct = result?.downloadUrl || result?.download_url || result?.video || pickUrl(result);
    if (typeof direct === 'string' && /^https?:\/\//i.test(direct)) return direct;
    return pickQualityUrl(result?.videos, quality);
}

async function mediaVideoDownload(url, format = '720p') {
    const { data } = await axios.get(`${mediaBase()}/api/download/ytmp4`, {
        params: { apikey: mediaKey(), format, url },
        timeout: 180000,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (!data?.success) throw new Error(data?.result?.error || 'Media API failed');
    const dl_url = pickUrl(data.result);
    if (!dl_url) throw new Error('Media API returned no download URL');
    return { title: data.result?.title || 'Video', download: dl_url, sourceUrl: data.result?.url || url };
}

async function princeVideoDownload(url, quality = '720') {
    const watchUrl = toYouTubeWatchUrl(url);
    const q = videoQuality(quality);
    const endpoint = new URL('/api/download/ytvideo', princeBase());
    endpoint.searchParams.set('apikey', princeKey());
    endpoint.searchParams.set('quality', q);
    endpoint.searchParams.set('url', watchUrl);
    const { data, status } = await axios.get(endpoint.toString(), {
        timeout: 25000,
        validateStatus: () => true,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    const result = data?.result || data;
    if (status >= 400 || data?.success === false || result?.error) {
        throw new Error(result?.error || data?.message || data?.error || `Prince API HTTP ${status}`);
    }
    const dl_url = princeFileUrl(result, q);
    if (!dl_url) throw new Error('Prince API returned no download URL');
    return { title: result?.title || 'Video', download: dl_url, sourceUrl: watchUrl };
}

async function hectorVideoDownload(url, quality = '720') {
    const { data, status } = await axios.get('https://yt-dl.officialhectormanuel.workers.dev', {
        params: { url: toYouTubeWatchUrl(url) },
        timeout: 30000,
        validateStatus: () => true,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (status >= 400 || data?.status === false) {
        throw new Error(data?.message || data?.error || `Hector API HTTP ${status}`);
    }
    const q = videoQuality(quality);
    const dl_url = pickQualityUrl(data?.videos, q) || pickQualityUrl(data?.result?.videos, q) || princeFileUrl(data, q);
    if (!dl_url || /[?&]format=mp3(?:&|$)/i.test(dl_url)) {
        throw new Error('Hector API returned no video URL');
    }
    return { title: data?.title || 'Video', download: dl_url, sourceUrl: url };
}

function isAudioDownloadUrl(url) {
    const u = String(url || '');
    return /mime_type=audio_|ies-music\.tiktokcdn|audio_mpeg|\/audio\//i.test(u);
}

async function mediaTikTokDownload(url) {
    const { data } = await axios.get(`${mediaBase()}/api/download/tiktok`, {
        params: { apikey: mediaKey(), url },
        timeout: 180000,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (!data?.success) throw new Error(data?.result?.error || 'Media API failed');
    const result = data.result || {};
    const images = Array.isArray(result.images) ? result.images.filter((u) => /^https?:\/\//i.test(u)) : [];
    const dl_url = pickUrl(result);
    if (!dl_url && !images.length) throw new Error('Media API returned no download URL');
    return {
        title: result.title || 'TikTok Video',
        thumbnail: result.thumbnail || null,
        download: dl_url && !isAudioDownloadUrl(dl_url) ? dl_url : null,
        audio: dl_url && isAudioDownloadUrl(dl_url) ? dl_url : null,
        images,
    };
}

function pickAiText(data) {
    if (!data) return null;
    if (typeof data === 'string' && data.trim()) return data.trim();
    const candidates = [
        data.result,
        data.msg,
        data.message,
        data.answer,
        data.response,
        data.data?.response,
        data.data?.result,
        data.data?.message,
        data.data,
    ];
    for (const c of candidates) {
        if (typeof c === 'string' && c.trim()) return c.trim();
        if (c && typeof c === 'object' && typeof c.text === 'string' && c.text.trim()) return c.text.trim();
    }
    return null;
}

async function mediaChatAI(text) {
    const { data, status } = await axios.get(`${mediaBase()}/api/ai/chat`, {
        params: { apikey: mediaKey(), text, query: text, q: text },
        timeout: 60000,
        validateStatus: () => true,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (status >= 400 || data?.success === false) {
        throw new Error(data?.error || data?.message || data?.result?.error || `Media AI HTTP ${status}`);
    }
    const answer = pickAiText(data);
    if (!answer) throw new Error('Media AI returned empty response');
    return answer;
}

async function mediaGptAI(text) {
    const { data, status } = await axios.get(`${mediaBase()}/api/ai/gpt`, {
        params: { apikey: mediaKey(), text, query: text, q: text },
        timeout: 60000,
        validateStatus: () => true,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (status >= 400 || data?.success === false) {
        throw new Error(data?.error || data?.message || data?.result?.error || `Media GPT HTTP ${status}`);
    }
    const answer = pickAiText(data);
    if (!answer) throw new Error('Media GPT returned empty response');
    return answer;
}

async function fallbackChatAI(text) {
    const endpoints = [
        () =>
            axios.get('https://api.shizo.top/ai/gpt', {
                params: { apikey: 'shizo', query: text },
                timeout: 30000,
                headers: { 'User-Agent': UA },
            }),
        () => axios.get('https://zellapi.autos/ai/chatbot', { params: { text }, timeout: 30000, headers: { 'User-Agent': UA } }),
    ];
    let lastError;
    for (const run of endpoints) {
        try {
            const { data } = await run();
            const answer = pickAiText(data);
            if (answer) return answer;
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError || new Error('All AI fallbacks failed');
}

async function mediaFacebookDownload(url) {
    const { data } = await axios.get(`${mediaBase()}/api/download/facebook`, {
        params: { apikey: mediaKey(), url },
        timeout: 180000,
        headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    if (!data?.success) throw new Error(data?.result?.error || 'Media API failed');
    const dl_url = pickUrl(data.result);
    if (!dl_url) throw new Error('Media API returned no download URL');
    return { title: data.result?.title || 'Facebook Video', download: dl_url };
}

function isMediaUrl(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url) && !/error|cannot be null/i.test(url);
}

async function getTwitterElite(url) {
    const { data } = await axios.get('https://eliteprotech-apis.zone.id/x', {
        params: { url },
        timeout: 30000,
        headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (data?.status !== 'success') throw new Error('Elite X API failed');
    const videos = (data.videos || []).filter((v) => isMediaUrl(v?.url));
    const mp3Url = isMediaUrl(data.mp3?.url) ? data.mp3.url : null;
    const thumbnail = isMediaUrl(data.thumbnail) ? data.thumbnail : null;
    if (!videos.length && !thumbnail && !mp3Url) throw new Error('No media in Elite response');
    return { videos, mp3Url, thumbnail };
}

async function getTwitterPrince(url) {
    const { data } = await axios.get(`${princeBase()}/api/download/twitter`, {
        params: { apikey: princeKey(), url },
        timeout: 30000,
        headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (!data?.success) throw new Error('Prince Twitter API failed');
    const result = data.result || {};
    const videos = (result.videoUrls || []).filter((v) => isMediaUrl(v?.url));
    const thumbnail = isMediaUrl(result.thumbnail) ? result.thumbnail : null;
    if (!videos.length && !thumbnail) throw new Error('No media in Prince response');
    return { videos, mp3Url: null, thumbnail };
}

async function giftedSongDownload(youtubeUrl) {
    const eps = ['ytmp3', 'ytaudio'];
    let last;
    for (const base of ['https://api.giftedtech.co.ke', 'https://api.gifted.co.ke']) {
        for (const ep of eps) {
            try {
                const { data } = await axios.get(
                    `${base}/api/download/${ep}?apikey=gifted&url=${encodeURIComponent(youtubeUrl)}`,
                    AXIOS_DEFAULTS
                );
                const r = data?.result || data?.data || data;
                const url = r?.download_url || r?.downloadUrl || r?.url || r?.download;
                if (url && /^https?:\/\//i.test(url)) return { download: url, title: r?.title || null };
            } catch (e) {
                last = e;
            }
        }
    }
    throw last || new Error('gifted: no url');
}

async function ruhendSongDownload(youtubeUrl) {
    const mod = require('ruhend-scraper');
    const fn = mod.ytmp3 || mod.default?.ytmp3 || mod.ytdl || mod.default?.ytdl;
    if (typeof fn !== 'function') throw new Error('ruhend-scraper: ytmp3 not found');
    const r = await fn(youtubeUrl);
    const url = r?.audio || r?.download || r?.url || r?.result?.audio || r?.data?.audio || r?.mp3;
    if (!url) throw new Error('ruhend: no url');
    return { download: url, title: r?.title || null };
}

async function ytdlCoreSongDownload(youtubeUrl) {
    const ytdl = require('ytdl-core');
    const chunks = [];
    const stream = ytdl(youtubeUrl, { filter: 'audioonly', quality: 'highestaudio', highWaterMark: 1 << 25 });
    await new Promise((resolve, reject) => {
        const t = setTimeout(() => {
            stream.destroy();
            reject(new Error('ytdl-core timeout'));
        }, 90000);
        stream.on('data', (d) => chunks.push(d));
        stream.on('end', () => {
            clearTimeout(t);
            resolve();
        });
        stream.on('error', (e) => {
            clearTimeout(t);
            reject(e);
        });
    });
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error('ytdl-core: empty');
    return { buffer };
}

module.exports = {
    findYtdlp,
    giftedSongDownload,
    ruhendSongDownload,
    ytdlCoreSongDownload,
    api,
    UA,
    AXIOS_DEFAULTS,
    sleep,
    tryRequest,
    pickUrl,
    isIpLockedCdn,
    isPermanentError,
    breakerSkip,
    breakerTrip,
    ytdlpSongDownload,
    ensureYtdlp,
    extraSongDownload,
    isMediaUrl,
    mediaBase,
    mediaKey,
    toYouTubeWatchUrl,
    mediaSongDownload,
    hectorSongDownload,
    princeSongDownload,
    prexzySongDownload,
    getEliteProTechDownloadByUrl,
    getYupraDownloadByUrl,
    getOkatsuDownloadByUrl,
    getIzumiDownloadByUrl,
    getEliteProTechVideoByUrl,
    getYupraVideoByUrl,
    getOkatsuVideoByUrl,
    mediaVideoDownload,
    princeVideoDownload,
    hectorVideoDownload,
    mediaTikTokDownload,
    mediaChatAI,
    mediaGptAI,
    fallbackChatAI,
    pickAiText,
    mediaFacebookDownload,
    getTwitterElite,
    getTwitterPrince,
};
