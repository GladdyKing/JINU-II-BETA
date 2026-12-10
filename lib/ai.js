const axios = require('axios');
const settings = require('../settings');
const api = require('./api');

const H = { 'User-Agent': api.UA };
const limit = (p, ms = 25000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function openAiStyle(url, key, model, prompt, system) {
    const messages = [];
    if (system) messages.push({ role: 'system', content: system });
    messages.push({ role: 'user', content: prompt });
    return axios
        .post(
            url,
            { model, messages, temperature: 0.8, max_tokens: 300 },
            { timeout: 25000, headers: { ...H, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } }
        )
        .then((r) => text(r.data?.choices?.[0]?.message?.content));
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
let _geminiModels;

async function geminiModels(key) {
    if (_geminiModels) return _geminiModels;
    const pinned = settings.geminiModel ? [settings.geminiModel] : [];
    try {
        const r = await axios.get(`${GEMINI}/models`, { params: { key, pageSize: 200 }, timeout: 10000, headers: H });
        const names = (r.data?.models || [])
            .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
            .map((m) => String(m.name).replace('models/', ''))
            .filter((n) => /^gemini-[\d.]+-flash$/.test(n))
            .sort((x, y) => y.localeCompare(x, undefined, { numeric: true }));
        if (names.length) return (_geminiModels = [...pinned, ...names.slice(0, 3)]);
    } catch (e) {
        console.error(
            `[gemini] could not list models: HTTP ${e?.response?.status || '-'} ${String(e?.response?.data?.error?.message || e?.message).slice(0, 100)}`
        );
    }
    return [...pinned, 'gemini-3.8-flash', 'gemini-3.5-flash'];
}

async function askGemini(prompt, system) {
    const key = settings.geminiApiKey;
    if (!key) throw new Error('no Gemini key set');
    const body = { contents: [{ role: 'user', parts: [{ text: (system ? system + '\n\n' : '') + prompt }] }] };
    const fails = [];
    let firstMsg = '';
    for (const m of await geminiModels(key)) {
        try {
            const r = await axios.post(`${GEMINI}/models/${m}:generateContent`, body, {
                timeout: 15000,
                params: { key },
                headers: { ...H, 'Content-Type': 'application/json' },
            });
            const out = text(r.data?.candidates?.[0]?.content?.parts?.[0]?.text);
            if (out) return out;
        } catch (e) {
            const detail = e?.response?.data?.error?.message || e?.message;
            firstMsg = firstMsg || String(detail);
            fails.push(`${m}:${e?.response?.status || 'err'}`);
            console.error(`[gemini] ${m}: HTTP ${e?.response?.status || '-'} ${String(detail).slice(0, 120)}`);
            if ([400, 401, 403].includes(e?.response?.status) && !/not found|no longer/i.test(String(detail))) break;
        }
    }
    _geminiModels = undefined;
    throw new Error(`${fails.join(' ') || 'empty answer'} | ${firstMsg.slice(0, 90)}`);
}

function providers() {
    const list = [];
    if (settings.groqApiKey)
        list.push([
            'groq',
            (p, s) =>
                openAiStyle(
                    'https://api.groq.com/openai/v1/chat/completions',
                    settings.groqApiKey,
                    settings.groqModel || 'llama-3.3-70b-versatile',
                    p,
                    s
                ),
        ]);
    if (settings.geminiApiKey) list.push(['gemini', (p, s) => askGemini(p, s)]);
    if (settings.aiBaseUrl && settings.aiApiKey)
        list.push([
            'custom',
            (p, s) =>
                openAiStyle(
                    settings.aiBaseUrl.replace(/\/$/, '') + '/chat/completions',
                    settings.aiApiKey,
                    settings.aiModel || 'gpt-4o-mini',
                    p,
                    s
                ),
        ]);

    list.push([
        'pollinations',
        (p, s) =>
            axios
                .post(
                    'https://text.pollinations.ai/openai',
                    { model: 'openai', messages: [...(s ? [{ role: 'system', content: s }] : []), { role: 'user', content: p }] },
                    { timeout: 25000, headers: { ...H, 'Content-Type': 'application/json' } }
                )
                .then((r) => text(r.data?.choices?.[0]?.message?.content) || text(r.data)),
    ]);
    list.push([
        'pollinations-get',
        (p, s) =>
            axios
                .get('https://text.pollinations.ai/' + encodeURIComponent((s ? s + '\n\n' : '') + p).slice(0, 6000), {
                    timeout: 25000,
                    headers: H,
                    responseType: 'text',
                })
                .then((r) => text(r.data)),
    ]);
    list.push(['media-chat', (p, s) => api.mediaChatAI((s ? s + '\n\n' : '') + p)]);
    list.push(['media-gpt', (p, s) => api.mediaGptAI((s ? s + '\n\n' : '') + p)]);
    list.push(['fallbacks', (p, s) => api.fallbackChatAI((s ? s + '\n\n' : '') + p)]);
    return list;
}

async function ask(prompt, system) {
    const errs = [];
    const tasks = providers().map(([name, fn]) =>
        limit(Promise.resolve().then(() => fn(prompt, system)))
            .then((r) => {
                if (!r) throw new Error('empty answer');
                return r;
            })
            .catch((e) => {
                errs.push(`${name}: ${e?.response?.status ? 'HTTP ' + e.response.status : e?.message || e}`);
                throw e;
            })
    );
    try {
        return await Promise.any(tasks);
    } catch {
        console.error('[ai] all providers failed →', errs.join(' | '));
        throw new Error('all AI providers failed');
    }
}

async function testAll() {
    const out = [];
    await Promise.all(
        providers().map(async ([name, fn]) => {
            const t = Date.now();
            try {
                const r = await limit(
                    Promise.resolve().then(() => fn('Reply with just: ok')),
                    40000
                );
                out.push([name, !!r, r ? `${Date.now() - t}ms` : 'empty answer']);
            } catch (e) {
                out.push([name, false, e?.response?.status ? `HTTP ${e.response.status}` : String(e?.message || e).slice(0, 200)]);
            }
        })
    );
    return out;
}

module.exports = { ask, askGemini, testAll };
