const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const https = require('https');
const http = require('http');
const ipv4Https = new https.Agent({ family: 4, keepAlive: true });
const ipv4Http = new http.Agent({ family: 4, keepAlive: true });

const RETRYABLE = /ETIMEDOUT|ECONNRESET|ECONNABORTED|ENETUNREACH|EAI_AGAIN|ENOTFOUND|timeout/i;

async function getJSON(url, opts = {}) {
    const retries = opts.retries ?? 1;
    const timeout = opts.timeout ?? 15000;
    let lastErr;
    for (let i = 0; i <= retries; i++) {
        try {
            const r = await axios.get(url, {
                timeout,
                httpsAgent: ipv4Https,
                httpAgent: ipv4Http,
                headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) },
                params: opts.params,
            });
            return r.data;
        } catch (e) {
            lastErr = e;
            if (!RETRYABLE.test(`${e.code || ''} ${e.message || ''}`)) break;
            await new Promise((res) => setTimeout(res, 800));
        }
    }
    throw lastErr;
}

async function getJSONAny(urls, opts = {}) {
    let lastErr;
    for (const u of urls) {
        try {
            return await getJSON(u, { retries: 0, timeout: 10000, ...opts });
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr;
}
async function getText(url, opts = {}) {
    const r = await axios.get(url, {
        timeout: 25000,
        responseType: 'text',
        httpsAgent: ipv4Https,
        httpAgent: ipv4Http,
        headers: { 'User-Agent': UA, ...(opts.headers || {}) },
        maxRedirects: 8,
    });
    return { data: r.data, finalUrl: r.request?.res?.responseUrl || url };
}
async function getBuffer(url, headers = {}) {
    const r = await axios.get(url, {
        responseType: 'arraybuffer',
        httpsAgent: ipv4Https,
        httpAgent: ipv4Http,
        timeout: 120000,
        maxContentLength: 100 * 1024 * 1024,
        maxBodyLength: 100 * 1024 * 1024,
        headers: { 'User-Agent': UA, ...headers },
    });
    return { buffer: Buffer.from(r.data), type: String(r.headers['content-type'] || '').split(';')[0] };
}

function hedge(tasks, { stagger = 2500, accept = Boolean } = {}) {
    return new Promise((resolve, reject) => {
        let left = tasks.length,
            won = false,
            lastErr = new Error('No sources available');
        const started = tasks.map(() => false);
        const timers = [];
        const next = () => {
            const i = started.indexOf(false);
            if (i >= 0) launch(i);
        };
        const lose = (e) => {
            lastErr = e || lastErr;
            if (--left === 0 && !won) reject(lastErr);
            else next();
        };
        const launch = (i) => {
            if (won || started[i]) return;
            started[i] = true;
            Promise.resolve()
                .then(tasks[i])
                .then(
                    (v) => {
                        if (won) return;
                        if (accept(v)) {
                            won = true;
                            timers.forEach(clearTimeout);
                            resolve(v);
                        } else lose(new Error('Source returned nothing usable'));
                    },
                    (e) => !won && lose(e)
                );
        };
        if (!tasks.length) return reject(lastErr);
        tasks.forEach((_, i) => timers.push(setTimeout(() => launch(i), i * stagger)));
    });
}

const enc = encodeURIComponent;
const num = (n, d = 2) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const urlIn = (t = '') => (String(t).match(/https?:\/\/[^\s]+/i) || [])[0];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

module.exports = { getJSON, getJSONAny, getText, getBuffer, hedge, enc, num, urlIn, pick, UA };
