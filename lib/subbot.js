const settings = require('../settings');

const followSock = (s) => ({
    newsletterFollow: async (jid) => {
        try {
            return await s.newsletterFollow(jid);
        } catch (e) {
            return s.newsletterFollow(String(jid).replace(/\.whatsapp\.net$/, ''));
        }
    },
});

const MAX = 3;
const live = new Map();
let collection = null;

async function db() {
    if (collection) return collection;
    if (!settings.mongoUri) throw new Error('Sub-bots are off: MONGO_URI is not set');
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(settings.mongoUri, {
        serverSelectionTimeoutMS: 15000,
        maxIdleTimeMS: 60000,
        retryReads: true,
        retryWrites: true,
    });
    client.on('error', (e) => console.error('[mongo]', e?.message || e));
    client.on('close', () => {
        collection = null;
    });
    await client.connect();
    collection = client.db('jinu').collection('subbots');
    return collection;
}

async function mongoAuth(num) {
    const { initAuthCreds, BufferJSON, proto } = require('@whiskeysockets/baileys');
    const col = await db();
    const read = async (key) => {
        const doc = await col.findOne({ _id: `${num}:${key}` });
        return doc ? JSON.parse(doc.v, BufferJSON.reviver) : null;
    };
    const write = (key, value) =>
        value
            ? col.updateOne({ _id: `${num}:${key}` }, { $set: { num, v: JSON.stringify(value, BufferJSON.replacer) } }, { upsert: true })
            : col.deleteOne({ _id: `${num}:${key}` });
    const creds = (await read('creds')) || initAuthCreds();
    const keys = {
        get: async (type, ids) => {
            const out = {};
            await Promise.all(
                ids.map(async (id) => {
                    let value = await read(`${type}-${id}`);
                    if (value && type === 'app-state-sync-key') value = proto.Message.AppStateSyncKeyData.fromObject(value);
                    out[id] = value;
                })
            );
            return out;
        },
        set: async (data) => {
            await Promise.all(
                Object.entries(data).flatMap(([type, ids]) => Object.entries(ids).map(([id, v]) => write(`${type}-${id}`, v)))
            );
        },
    };
    return { state: { creds, keys }, saveCreds: () => write('creds', creds) };
}

async function onMessage(sock, message) {
    if (!message?.message) return;
    const loader = require('./pluginLoader');
    const m = message.message;
    const rawText =
        m.conversation?.trim() ||
        m.extendedTextMessage?.text?.trim() ||
        m.imageMessage?.caption?.trim() ||
        m.videoMessage?.caption?.trim() ||
        m.buttonsResponseMessage?.selectedButtonId?.trim() ||
        m.templateButtonReplyMessage?.selectedId?.trim() ||
        m.listResponseMessage?.singleSelectReply?.selectedRowId?.trim() ||
        '';
    if (!/^\.\s*[\w-]+/.test(rawText)) return;
    const chatId = message.key.remoteJid;
    if (!chatId || chatId === 'status@broadcast') return;
    const senderId = message.key.participant || chatId;
    if (require('./isBanned').isBanned(senderId) && !/^\.\s*unban\b/i.test(rawText)) return;
    const isOwner = await require('./isOwner')(senderId).catch(() => false);
    const isSudo = await require('./index')
        .isSudo(senderId)
        .catch(() => false);
    const mode = require('./cache').readJSON('./data/messageCount.json', {});
    if (mode.isPublic === false && !isOwner && !message.key.fromMe) return;
    await loader.handle(sock, message, {
        chatId,
        senderId,
        isGroup: chatId.endsWith('@g.us'),
        isOwner,
        isSudo,
        rawText: rawText.replace(/^\.\s+/, '.'),
    });
}

async function remove(num) {
    const entry = live.get(num);
    if (entry) {
        entry.stopped = true;
        clearTimeout(entry.timer);
        await entry.sock?.logout().catch(() => {});
        entry.sock?.end?.();
        live.delete(num);
    }
    await (await db()).deleteMany({ num });
}

async function start(num, notify) {
    const baileys = require('@whiskeysockets/baileys');
    const makeSocket = baileys.default || baileys.makeWASocket;
    const entry = live.get(num) || { stopped: false, retries: 0 };
    entry.num = num;
    entry.status = 'connecting';
    entry.startedAt = entry.startedAt || Date.now();
    live.set(num, entry);
    const { state, saveCreds } = await mongoAuth(num);
    const { version } = await baileys.fetchLatestBaileysVersion();
    const sock = makeSocket({
        version,
        auth: state,
        logger: require('pino')({ level: 'silent' }),
        browser: baileys.Browsers.ubuntu('Chrome'),
        markOnlineOnConnect: false,
        syncFullHistory: false,
    });
    entry.sock = sock;
    require('./plainify').applyPlainify(sock);
    require('./channels').applyChannelGuard(sock);
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const m of messages) await onMessage(sock, m).catch((e) => console.error('[subbot]', e.message));
    });
    sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
        if (connection === 'open') {
            entry.status = 'online';
            entry.connectedAt = Date.now();
            entry.retries = 0;
            clearTimeout(entry.timer);
            const me = String(sock.user?.id || num)
                .split(':')[0]
                .split('@')[0];
            require('./channels')
                .followAll(followSock(sock), require('path').join(__dirname, '..', 'data', 'channel_followed.json'), me, (m) =>
                    console.log(`[subbot ${num}] ${m}`)
                )
                .catch(() => {});
        }
        if (connection === 'connecting') entry.status = 'connecting';
        if (connection !== 'close' || entry.stopped) return;
        entry.status = 'reconnecting';
        const code = lastDisconnect?.error?.output?.statusCode;
        if (code === baileys.DisconnectReason.loggedOut || ++entry.retries > 5)
            return code === baileys.DisconnectReason.loggedOut ? remove(num).catch(() => {}) : live.delete(num);
        setTimeout(() => !entry.stopped && start(num).catch((e) => console.error('[subbot]', e.message)), 5000 * entry.retries);
    });
    if (notify && !state.creds.registered) {
        entry.timer = setTimeout(() => !sock.authState?.creds?.registered && remove(num).catch(() => {}), 180000);
        await new Promise((r) => setTimeout(r, 3000));
        await notify(await sock.requestPairingCode(num));
    }
}

async function pair(num, notify) {
    await db();
    if (live.has(num)) throw new Error('You already have a sub-bot. Send .stopsubbot first.');
    if (live.size >= MAX) throw new Error(`All ${MAX} sub-bot slots are taken.`);
    live.set(num, { num, stopped: false, retries: 0, status: 'pairing', startedAt: Date.now() });
    try {
        await (await db()).deleteMany({ num });
        await start(num, notify);
    } catch (e) {
        await remove(num);
        throw e;
    }
}

let resumed = false;
async function resume() {
    if (resumed || !settings.mongoUri) return;
    resumed = true;
    const docs = await (
        await db()
    )
        .find({ _id: /:creds$/ })
        .limit(MAX)
        .toArray();
    for (const d of docs) await start(d.num).catch((e) => console.error('[subbot]', e.message));
}

async function listAll() {
    const rows = [...live.values()].map((e) => ({ num: e.num, status: e.status || 'connecting', since: e.connectedAt || e.startedAt }));
    if (settings.mongoUri) {
        try {
            const docs = await (await db()).find({ _id: /:creds$/ }).toArray();
            for (const d of docs) if (!rows.some((r) => r.num === d.num)) rows.push({ num: d.num, status: 'offline', since: 0 });
        } catch {}
    }
    return rows;
}

module.exports = { pair, remove, resume, list: () => [...live.keys()], listAll, max: MAX, onMessage };
