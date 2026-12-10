const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const http = axios.create({ timeout: 15000, headers: { 'User-Agent': UA } });
const pick = (a) => a[Math.floor(Math.random() * a.length)];

async function firstOf(...tasks) {
    let last;
    for (const t of tasks) {
        try {
            const v = await t();
            if (v) return v;
        } catch (e) {
            last = e;
        }
    }
    if (last) throw last;
    throw new Error('no result');
}

const FLIRT = [
    "Are you a campfire? Because you're hot and I want s'more.",
    'Do you have a map? I keep getting lost in your eyes.',
    "Is your name Wi-Fi? Because I'm feeling a strong connection.",
    "If you were a vegetable, you'd be a cute-cumber.",
    'Do you believe in love at first text, or should I message you again?',
    "Are you made of copper and tellurium? Because you're Cu-Te.",
    'I was going to say something smooth, but you already took my breath away.',
    'Is it hot in here, or is it just you?',
    'Do you have a name, or can I call you mine?',
    'Life without you would be like a broken pencil... pointless.',
];
const GOODNIGHT = [
    'Good night. May your dreams be softer than your pillow and your tomorrow brighter than today.',
    'Close your eyes, let go of the day. Tomorrow is a fresh page. Sleep well.',
    'The stars are out just for you tonight. Rest well and wake up ready to shine.',
    'Sleep tight and let the worries of today fade away. Good night.',
    'May peace follow you into your dreams. Good night and sweet dreams.',
    'Today is done. Rest your mind, recharge your soul. Good night.',
];
const ROSE = [
    'Happy Rose Day! Like a rose, you make every moment around you more beautiful.',
    'A rose for the one who makes my world bloom. Happy Rose Day!',
    'Roses are red, violets are blue, no flower on earth is as lovely as you. Happy Rose Day!',
    'Sending you a bouquet of smiles and a heart full of love this Rose Day.',
    'You are the rose in my garden of life. Happy Rose Day!',
];
const SHAYARI = [
    'Dil ki baat labon pe aati nahi, teri yaad dil se jaati nahi.',
    'Tere bina zindagi adhoori si lagti hai, har khushi mein ek kami si lagti hai.',
    'Mohabbat ka asar dheere dheere hota hai, dil kisi ka dheere dheere hota hai.',
    'Aankhon mein basa ke rakha hai tujhe, dil ki dhadkan bana ke rakha hai tujhe.',
    'Teri yaadon ka sahara hai, warna ye dil kab ka toot gaya hota.',
    'Ishq mein kuch is tarah hum tere ho gaye, bheed mein rehkar bhi tanha ho gaye.',
];
const TRUTH = [
    'What is the most embarrassing thing you have ever done?',
    'What is a secret you have never told anyone?',
    'Who was your first crush?',
    'What is the biggest lie you have ever told?',
    'What is your biggest fear?',
    'Have you ever cheated on a test?',
    'What is the most childish thing you still do?',
    "What is something you are glad your parents don't know about?",
    'Which of your friends annoys you the most?',
    'What is the worst gift you have ever received?',
];
const DARE = [
    'Send a voice note singing the chorus of your favourite song.',
    'Change your profile picture to a funny face for one hour.',
    "Text the 5th contact in your list 'I miss you' and screenshot the reply.",
    'Do 15 push-ups right now and send proof.',
    'Speak in an accent for the next 10 minutes.',
    'Send the last photo in your gallery without explaining it.',
    'Post a silly selfie in the group.',
    'Say the alphabet backwards in a voice note.',
];

const quote = () =>
    firstOf(
        async () => {
            const { data } = await http.get('https://dummyjson.com/quotes/random');
            return data?.quote ? `"${data.quote}"\n— ${data.author || 'Unknown'}` : null;
        },
        async () => {
            const { data } = await http.get('https://zenquotes.io/api/random');
            const q = Array.isArray(data) ? data[0] : null;
            return q?.q ? `"${q.q}"\n— ${q.a || 'Unknown'}` : null;
        },
        async () => {
            const { data } = await http.get('https://api.quotable.io/random');
            return data?.content ? `"${data.content}"\n— ${data.author || 'Unknown'}` : null;
        },
        async () =>
            pick([
                '"The only way to do great work is to love what you do." — Steve Jobs',
                '"It always seems impossible until it is done." — Nelson Mandela',
                '"Whether you think you can or you think you can\'t, you\'re right." — Henry Ford',
            ])
    );

const flirt = async () => pick(FLIRT);
const goodnight = async () => pick(GOODNIGHT);
const roseday = async () => pick(ROSE);
const shayari = async () => pick(SHAYARI);

const truth = () =>
    firstOf(
        async () => {
            const { data } = await http.get('https://api.truthordarebot.xyz/v1/truth');
            return data?.question || null;
        },
        async () => pick(TRUTH)
    );
const dare = () =>
    firstOf(
        async () => {
            const { data } = await http.get('https://api.truthordarebot.xyz/v1/dare');
            return data?.question || null;
        },
        async () => pick(DARE)
    );

async function meme() {
    const tryApi = async () => {
        const { data } = await http.get('https://meme-api.com/gimme');
        if (!data?.url) return null;
        const img = await http.get(data.url, { responseType: 'arraybuffer', timeout: 25000 });
        return { buffer: Buffer.from(img.data), caption: data.title || 'Meme' };
    };
    const tryDoge = async () => {
        const { data } = await http.get('https://meme-api.com/gimme/wholesomememes');
        if (!data?.url) return null;
        const img = await http.get(data.url, { responseType: 'arraybuffer', timeout: 25000 });
        return { buffer: Buffer.from(img.data), caption: data.title || 'Meme' };
    };
    return firstOf(tryApi, tryDoge);
}

async function lyrics(query) {
    const q = String(query || '').trim();
    return firstOf(
        async () => {
            const { data } = await http.get('https://lrclib.net/api/search', { params: { q } });
            const hit = (Array.isArray(data) ? data : []).find((x) => x.plainLyrics);
            return hit ? { title: hit.trackName, artist: hit.artistName, lyrics: hit.plainLyrics } : null;
        },
        async () => {
            const parts = q.split(/\s*[-–]\s*/);
            if (parts.length < 2) return null;
            const [artist, title] = parts;
            const { data } = await http.get(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`);
            return data?.lyrics ? { title, artist, lyrics: data.lyrics } : null;
        }
    );
}

async function facebook(url) {
    const apiLib = require('./api');
    return firstOf(
        async () => {
            const { execFile } = require('child_process');
            const bin = apiLib.findYtdlp && apiLib.findYtdlp();
            if (!bin) return null;
            const out = await new Promise((res, rej) =>
                execFile(bin, ['-g', '-f', 'best[ext=mp4]/best', '--no-playlist', '--no-warnings', url], { timeout: 60000 }, (e, o) =>
                    e ? rej(e) : res(String(o))
                )
            );
            return out.trim().split('\n')[0] || null;
        },
        async () => (await apiLib.mediaFacebookDownload(url)).download,
        async () => {
            const { data } = await http.post('https://getfvid.com/downloader', new URLSearchParams({ url }).toString(), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            const m = String(data).match(/href="(https?:\/\/[^"]+)"[^>]*>\s*(?:Download in Normal Quality|Download in HD Quality)/i);
            return m ? m[1].replace(/&amp;/g, '&') : null;
        }
    );
}

async function trackSearch(q) {
    const { data } = await http.get('https://api.deezer.com/search', { params: { q, limit: 1 } });
    const t = data?.data?.[0];
    if (!t) return null;
    const mm = Math.floor(t.duration / 60),
        ss = String(t.duration % 60).padStart(2, '0');
    return {
        title: t.title,
        artist: t.artist?.name,
        album: t.album?.title,
        duration: `${mm}:${ss}`,
        cover: t.album?.cover_big || t.album?.cover,
        url: t.link,
    };
}

module.exports = { facebook, trackSearch, quote, flirt, goodnight, roseday, shayari, truth, dare, meme, lyrics, firstOf, http, pick };
