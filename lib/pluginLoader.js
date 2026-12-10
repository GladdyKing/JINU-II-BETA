const fs = require('fs');
const path = require('path');
const ui = require('./ui');
const isAdmin = require('./isAdmin');
const { toSmallCaps } = require('./plainify');

const PLUGIN_DIR = path.join(__dirname, '..', 'plugins');
const getPrefix = () => {
    try {
        return require('./prefix').current();
    } catch {
        return '.';
    }
};

const CHANNEL_INFO = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};
const { Gladdy, queue: gladdyQueue } = require('./command');
global.Gladdy = Gladdy;
const adaptGladdy = (d) =>
    d.run
        ? d
        : {
              name: d.name,
              aliases: d.aliases || d.alias,
              category: d.category,
              desc: d.desc,
              usage: d.usage,
              owner: d.owner,
              group: d.group,
              admin: d.admin,
              botAdmin: d.botAdmin,
              hidden: d.hidden,
              run: (ctx) => d.handler(ctx.sock, ctx.message, { ...ctx, channelInfo: CHANNEL_INFO }),
          };

const registry = new Map();
let failedCount = 0;
const byFile = new Map();

const CATEGORY_EMOJI = {
    general: '🌐',
    admin: '👮',
    owner: '🔒',
    'sticker & image': '🎨',
    pies: '🖼️',
    games: '🎮',
    'ai commands': '🤖',
    fun: '🎯',
    textmaker: '🔤',
    downloader: '📥',
    misc: '🧩',
    anime: '🌸',
    github: '💻',
    islamic: '🕌',
    'search & info': '🔎',
    utilities: '🧰',
    converters: '🔁',
    'text tools': '🔤',
    encoding: '🔐',
};
const CATEGORY_ORDER = Object.keys(CATEGORY_EMOJI);

function walk(dir) {
    let out = [];
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) out = out.concat(walk(p));
        else if (e.isFile() && e.name.endsWith('.js') && !e.name.startsWith('_')) out.push(p);
    }
    return out;
}

function normalise(exp, file) {
    const base = path.basename(file, '.js');
    let list = [];
    if (Array.isArray(exp)) list = exp;
    else if (exp && typeof exp.run === 'function') list = [exp];
    else if (exp && typeof exp === 'object') {
        list = Object.entries(exp)
            .filter(([, v]) => v && typeof v.run === 'function')
            .map(([k, v]) => ({ name: k, ...v }));
    }
    return list
        .filter((p) => p && typeof p.run === 'function')
        .map((p) => ({
            name: String(p.name || (Array.isArray(p.command) ? p.command[0] : p.command) || base).toLowerCase(),
            aliases: []
                .concat(p.aliases || p.alias || (Array.isArray(p.command) ? p.command.slice(1) : []))
                .map((a) => String(a).toLowerCase()),
            category: p.category || 'Misc',
            desc: p.desc || p.description || '',
            usage: p.usage || '',
            owner: !!p.owner,
            group: !!p.group,
            admin: !!p.admin,
            botAdmin: !!p.botAdmin,
            hidden: !!p.hidden,
            run: p.run,
            file,
        }));
}

function unregisterFile(file) {
    for (const p of byFile.get(file) || []) {
        for (const k of [p.name, ...p.aliases]) if (registry.get(k) === p) registry.delete(k);
    }
    byFile.delete(file);
}

function loadFile(file) {
    unregisterFile(file);
    try {
        delete require.cache[require.resolve(file)];
        gladdyQueue.length = 0;
        let plugins = normalise(require(file), file);
        if (gladdyQueue.length) plugins = plugins.concat(normalise(gladdyQueue.splice(0).map(adaptGladdy), file));
        for (const p of plugins) {
            for (const k of [p.name, ...p.aliases]) {
                if (registry.has(k) && registry.get(k).file !== file) {
                    console.warn(`[plugins] "${k}" in ${path.basename(file)} overrides ${path.basename(registry.get(k).file)}`);
                }
                registry.set(k, p);
            }
        }
        byFile.set(file, plugins);
        return plugins.length;
    } catch (e) {
        failedCount++;
        console.error(`[plugins] failed to load ${path.basename(file)}:`, e.message);
        return 0;
    }
}

function loadAll() {
    registry.clear();
    byFile.clear();
    failedCount = 0;
    let n = 0;
    for (const f of walk(PLUGIN_DIR)) n += loadFile(f);
    console.log(`[plugins] loaded ${n} command(s) from /plugins`);
    return n;
}

let _watching = false;
function watch() {
    if (_watching || !fs.existsSync(PLUGIN_DIR)) return;
    _watching = true;
    const timers = {};
    try {
        fs.watch(PLUGIN_DIR, { recursive: true }, (_ev, name) => {
            if (!name || !name.endsWith('.js') || path.basename(name).startsWith('_')) return;
            const file = path.join(PLUGIN_DIR, name);
            clearTimeout(timers[file]);
            timers[file] = setTimeout(() => {
                if (fs.existsSync(file)) {
                    const n = loadFile(file);
                    console.log(`[plugins] reloaded ${name} (${n})`);
                } else {
                    unregisterFile(file);
                    console.log(`[plugins] removed ${name}`);
                }
            }, 200);
        });
    } catch (e) {
        console.warn('[plugins] live reload unavailable:', e.message);
    }
}

const NO_BUTTON_KEYS = [
    'react',
    'delete',
    'contacts',
    'video',
    'audio',
    'sticker',
    'document',
    'poll',
    'location',
    'forward',
    'edit',
    'interactiveButtons',
    'buttons',
    'sections',
    'viewOnce',
];
function withButtons(sock, name) {
    let btns;
    try {
        const v = require('./cmdButtons')[name];
        btns = typeof v === 'function' ? v() : v;
    } catch {}
    if (!btns || !btns.length) return sock;
    const { sendButtons } = require('./buttons');
    let done = false;
    const w = Object.create(sock);
    w.sendMessage = (jid, content, opts = {}) => {
        try {
            if (
                !done &&
                content &&
                typeof content === 'object' &&
                jid &&
                !String(jid).endsWith('@broadcast') &&
                !NO_BUTTON_KEYS.some((k) => k in content)
            ) {
                const text = typeof content.text === 'string' ? content.text : typeof content.caption === 'string' ? content.caption : null;
                if (text) {
                    done = true;
                    return sendButtons(
                        sock,
                        jid,
                        { text, image: content.image || null, buttons: btns, mentions: content.mentions || [], footer: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ' },
                        opts.quoted
                    );
                }
            }
        } catch (e) {
            console.log('[buttons] attach failed:', e?.message || e);
        }
        return sock.sendMessage(jid, content, opts);
    };
    return w;
}

function makeContext(sock, message, base, cmd, args) {
    const { chatId, senderId, isGroup, isOwner, isSudo, rawText } = base;
    const quotedMsg = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
        quotedMsg?.conversation ||
        quotedMsg?.extendedTextMessage?.text ||
        quotedMsg?.imageMessage?.caption ||
        quotedMsg?.videoMessage?.caption ||
        '';
    const ctx = {
        sock,
        message,
        chatId,
        senderId,
        isGroup,
        isOwner,
        isSudo: !!isSudo,
        rawText,
        fromMe: !!message.key?.fromMe,
        userMessage: String(rawText || '')
            .toLowerCase()
            .replace(/\.\s+/g, '.')
            .trim(),
        prefix: getPrefix(),
        command: cmd,
        args,
        argv: args.split(/\s+/).filter(Boolean),
        quoted: quotedMsg,
        quotedText,
        text: args || quotedText || '',
        mentioned: message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [],
        mentionedJid: message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [],
        quotedMessage: quotedMsg,
        pushName: message.pushName || '',
        isSenderAdmin: false,
        isBotAdmin: false,
        reply: (text, extra = {}) => sock.sendMessage(chatId, { text, ...extra }, { quoted: message }),
        send: (content, opts = {}) => sock.sendMessage(chatId, content, { quoted: message, ...opts }),
        react: (emoji) => sock.sendMessage(chatId, { react: { text: emoji, key: message.key } }),
        panel: (emoji, title, lines, footer) =>
            sock.sendMessage(chatId, { text: ui.panel(emoji, title, lines, footer) }, { quoted: message }),
        card: (emoji, title, lines, footer) =>
            sock.sendMessage(chatId, { text: ui.card(emoji, title, lines, footer) }, { quoted: message }),
        usage: (u) => sock.sendMessage(chatId, { text: ui.card('📌', 'Usage', [u]) }, { quoted: message }),
        groupMetadata: () => sock.groupMetadata(chatId),
    };
    return ctx;
}

async function handle(sock, message, base) {
    const m = (base.rawText || '').match(/^\.\s*([\w-]+)(?:\s+([\s\S]*))?$/);
    if (!m) return false;
    const cmd = m[1].toLowerCase();
    const p = registry.get(cmd);
    if (!p) return false;

    const ctx = makeContext(withButtons(sock, p.name), message, base, cmd, (m[2] || '').trim());
    const deny = (t) => ctx.send({ text: ui.denied(t) });

    try {
        if (p.owner && !ctx.isOwner) {
            await deny('This command is only for the owner or sudo.');
            return true;
        }
        if (p.group && !ctx.isGroup) {
            await ctx.send({ text: ui.error('This command can only be used in groups.', 'Groups only') });
            return true;
        }
        if ((p.admin || p.botAdmin) && ctx.isGroup) {
            const st = await isAdmin(sock, ctx.chatId, ctx.senderId);
            ctx.isSenderAdmin = !!st.isSenderAdmin;
            ctx.isBotAdmin = !!st.isBotAdmin;
            if (p.admin && !ctx.isSenderAdmin && !ctx.isOwner && !message.key.fromMe) {
                await deny('Only group admins can use this command.');
                return true;
            }
            if (p.botAdmin && !ctx.isBotAdmin) {
                await ctx.send({ text: ui.error('Make the bot an admin first.', 'Bot not admin') });
                return true;
            }
        }
        await p.run.call(p, ctx);
    } catch (e) {
        console.error(`[plugin .${cmd}]`, e?.message || e);
        try {
            await ctx.send({ text: ui.error(`Something went wrong: ${String(e?.message || e).slice(0, 150)}`, 'Error') });
        } catch {}
    }
    return true;
}

function menu() {
    const cats = new Map();
    const seen = new Set();
    for (const p of registry.values()) {
        if (p.hidden || seen.has(p)) continue;
        seen.add(p);
        const key = p.category.toLowerCase();
        if (!cats.has(key)) cats.set(key, { title: p.category, cmds: [] });
        cats.get(key).cmds.push(`${getPrefix()}${p.name}`);
    }
    const rank = (k) => {
        const i = CATEGORY_ORDER.indexOf(k);
        return i === -1 ? 999 : i;
    };
    return [...cats.entries()]
        .sort((a, b) => rank(a[0]) - rank(b[0]))
        .map(([k, v]) => [CATEGORY_EMOJI[k] || '📦', toSmallCaps(v.title), v.cmds.sort()]);
}

const count = () => new Set(registry.values()).size;

const stats = () => ({ loaded: count(), failed: failedCount });

module.exports = { loadAll, watch, handle, menu, count, stats, registry };
