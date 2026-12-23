const fs = require('fs');
const path = require('path');
const { tmpdir } = require('os');
const { downloadContentFromMessage, jidNormalizedUser } = require('@whiskeysockets/baileys');
const { writeFile } = require('fs/promises');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'antidelete', category: 'Owner', use: '.antidelete', owner: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.handleAntideleteCommand(sock, chatId, message, args.toLowerCase());
    }
);

const messageStore = new Map();
const CONFIG_PATH = path.join(__dirname, '../../data/antidelete.json');
const TEMP_MEDIA_DIR = path.join(__dirname, '../../data/ad_media');

if (!fs.existsSync(TEMP_MEDIA_DIR)) {
    fs.mkdirSync(TEMP_MEDIA_DIR, { recursive: true });
}

const getFolderSizeInMB = (folderPath) => {
    try {
        const files = fs.readdirSync(folderPath);
        let totalSize = 0;

        for (const file of files) {
            const filePath = path.join(folderPath, file);
            if (fs.statSync(filePath).isFile()) {
                totalSize += fs.statSync(filePath).size;
            }
        }

        return totalSize / (1024 * 1024);
    } catch (err) {
        console.error('Error getting folder size:', err);
        return 0;
    }
};

const cleanTempFolderIfLarge = () => {
    try {
        const now = Date.now();
        let files = fs.readdirSync(TEMP_MEDIA_DIR).map((f) => {
            const p = path.join(TEMP_MEDIA_DIR, f);
            const st = fs.statSync(p);
            return { p, size: st.size, t: st.mtimeMs };
        });
        for (const f of files)
            if (now - f.t > 6 * 3600 * 1000) {
                try {
                    fs.unlinkSync(f.p);
                } catch {}
            }
        files = files.filter((f) => fs.existsSync(f.p)).sort((a, b) => a.t - b.t);
        let total = files.reduce((n, f) => n + f.size, 0);
        for (const f of files) {
            if (total <= 300 * 1024 * 1024) break;
            try {
                fs.unlinkSync(f.p);
                total -= f.size;
            } catch {}
        }
    } catch (err) {
        console.error('Temp cleanup error:', err);
    }
};
setInterval(cleanTempFolderIfLarge, 10 * 60 * 1000);

function loadAntideleteConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) return { enabled: false };
        return JSON.parse(fs.readFileSync(CONFIG_PATH));
    } catch {
        return { enabled: false };
    }
}

function saveAntideleteConfig(config) {
    try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
    } catch (err) {
        console.error('Config save error:', err);
    }
}

const isOwnerOrSudo = require('../../lib/isOwner');

async function handleAntideleteCommand(sock, chatId, message, match) {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

    if (!message.key.fromMe && !isOwner) {
        return sock.sendMessage(
            chatId,
            {
                text: `🚫 Unauthorized access

Only the bot owner can use this command.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
    }

    const config = loadAntideleteConfig();

    if (!match) {
        return sock.sendMessage(
            chatId,
            {
                text: `🛡️ JINU-II BETA antidelete setup

📌 Status: ${config.enabled ? '✅ Enabled' : '❌ Disabled'}

💡 Commands:
  *.Antidelete on* – enable
  *.Antidelete off* – disable

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
    }

    if (match === 'on') {
        config.enabled = true;
    } else if (match === 'off') {
        config.enabled = false;
    } else {
        return sock.sendMessage(
            chatId,
            {
                text: `⚠️ Invalid command

Use *.antidelete* to check status
Or *.antidelete on/off* to toggle

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
    }

    saveAntideleteConfig(config);
    return sock.sendMessage(
        chatId,
        {
            text: `✅ Config updated

🛡️ Antidelete: ${match === 'on' ? 'Enabled ✅' : 'Disabled ❌'}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        },
        { quoted: message }
    );
}

const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const MAX_STORED = 3000;

function unwrap(m) {
    let viewOnce = false;
    for (let i = 0; i < 8 && m; i++) {
        if (m.ephemeralMessage) m = m.ephemeralMessage.message;
        else if (m.viewOnceMessageV2Extension) {
            viewOnce = true;
            m = m.viewOnceMessageV2Extension.message;
        } else if (m.viewOnceMessageV2) {
            viewOnce = true;
            m = m.viewOnceMessageV2.message;
        } else if (m.viewOnceMessage) {
            viewOnce = true;
            m = m.viewOnceMessage.message;
        } else if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message;
        else if (m.editedMessage) m = m.editedMessage.message;
        else break;
    }
    return { msg: m || {}, viewOnce };
}

const MIME_EXT = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/3gpp': '3gp',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
    'audio/amr': 'amr',
    'audio/wav': 'wav',
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'application/vnd.android.package-archive': 'apk',
    'text/plain': 'txt',
};
function extFor(mime = '', fileName = '', fallback = 'bin') {
    const fromName = path.extname(fileName || '').replace('.', '');
    if (fromName) return fromName;
    const base = String(mime).split(';')[0].trim().toLowerCase();
    return MIME_EXT[base] || base.split('/')[1] || fallback;
}

async function downloadBuffer(node, type) {
    const stream = await downloadContentFromMessage(node, type);
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
}

function realJid(key) {
    return key.participantAlt || key.participantPn || key.senderPn || key.remoteJidAlt || null;
}

const MEDIA_KINDS = [
    ['imageMessage', 'image'],
    ['videoMessage', 'video'],
    ['ptvMessage', 'video'],
    ['audioMessage', 'audio'],
    ['stickerMessage', 'sticker'],
    ['documentMessage', 'document'],
];

function pruneStore() {
    while (messageStore.size > MAX_STORED) {
        const oldest = messageStore.keys().next().value;
        const e = messageStore.get(oldest);
        if (e?.mediaPath) {
            try {
                fs.unlinkSync(e.mediaPath);
            } catch {}
        }
        messageStore.delete(oldest);
    }
}

async function storeMessage(sock, message) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return;
        if (!message.key?.id || !message.message) return;
        if (message.message.protocolMessage) return;
        if (message.key.remoteJid === 'status@broadcast') return;

        const messageId = message.key.id;
        const { msg, viewOnce: wrappedViewOnce } = unwrap(message.message);
        const sender = message.key.participant || message.key.remoteJid;
        const entry = {
            content: '',
            mediaType: '',
            mediaPath: '',
            mimetype: '',
            fileName: '',
            ptt: false,
            gif: false,
            viewOnce: false,
            failed: '',
            sender,
            senderAlt: realJid(message.key),
            fromMe: !!message.key.fromMe,
            group: message.key.remoteJid.endsWith('@g.us') ? message.key.remoteJid : null,
            timestamp: Date.now(),
        };

        if (msg.conversation) entry.content = msg.conversation;
        else if (msg.extendedTextMessage?.text) entry.content = msg.extendedTextMessage.text;
        else if (msg.contactMessage)
            entry.content = `📇 Contact: ${msg.contactMessage.displayName || ''}\n${msg.contactMessage.vcard || ''}`.trim();
        else if (msg.contactsArrayMessage)
            entry.content = `📇 Contacts: ${(msg.contactsArrayMessage.contacts || []).map((c) => c.displayName).join(', ')}`;
        else if (msg.locationMessage || msg.liveLocationMessage) {
            const l = msg.locationMessage || msg.liveLocationMessage;
            entry.content = `📍 Location: https://maps.google.com/?q=${l.degreesLatitude},${l.degreesLongitude}${l.name ? '\n' + l.name : ''}`;
        } else if (msg.pollCreationMessage || msg.pollCreationMessageV3) {
            const p = msg.pollCreationMessage || msg.pollCreationMessageV3;
            entry.content = `📊 Poll: ${p.name}\n${(p.options || []).map((o) => '• ' + o.optionName).join('\n')}`;
        }

        for (const [key, type] of MEDIA_KINDS) {
            const node = msg[key];
            if (!node) continue;
            entry.mediaType = type;
            entry.content = node.caption || entry.content || '';
            entry.mimetype = node.mimetype || '';
            entry.fileName = node.fileName || '';
            entry.ptt = !!node.ptt;
            entry.gif = !!node.gifPlayback;
            entry.viewOnce = wrappedViewOnce || !!node.viewOnce;

            if (Number(node.fileLength) > MAX_MEDIA_BYTES) {
                entry.failed = 'file too large to keep';
                break;
            }
            try {
                const buffer = await downloadBuffer(node, type);
                const ext =
                    type === 'sticker'
                        ? 'webp'
                        : extFor(
                              entry.mimetype,
                              entry.fileName,
                              type === 'image' ? 'jpg' : type === 'video' ? 'mp4' : type === 'audio' ? 'ogg' : 'bin'
                          );
                entry.mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}.${ext}`);
                await writeFile(entry.mediaPath, buffer);
            } catch (e) {
                entry.failed = e?.message || 'download failed';
                entry.mediaPath = '';
            }
            break;
        }

        if (!entry.content && !entry.mediaType) return;

        messageStore.set(messageId, entry);
        pruneStore();

        if (entry.viewOnce && entry.mediaPath && !entry.fromMe) {
            try {
                const ownerJid = jidNormalizedUser(sock.user.id);
                const who = (entry.senderAlt || sender).split('@')[0];
                const caption = `👁️ Anti-viewonce

🗂️ Type: ${entry.mediaType}
👤 Sent by: @${who}${entry.group ? '\n👥 Group: ' + entry.group : ''}${entry.content ? '\n💬 ' + entry.content : ''}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;
                await sendRecovered(sock, ownerJid, entry, caption, [entry.senderAlt || sender]);
            } catch (e) {
                console.error('anti-viewonce forward error:', e?.message || e);
            }
        }
    } catch (err) {
        console.error('storeMessage error:', err);
    }
}

async function sendRecovered(sock, to, entry, caption, mentions = []) {
    const buf = fs.readFileSync(entry.mediaPath);
    const mimetype = entry.mimetype || undefined;
    switch (entry.mediaType) {
        case 'image':
            return sock.sendMessage(to, { image: buf, caption, mentions });
        case 'video':
            return sock.sendMessage(to, { video: buf, caption, mentions, mimetype: mimetype || 'video/mp4', gifPlayback: entry.gif });
        case 'audio':
            await sock.sendMessage(to, { text: caption, mentions });
            return sock.sendMessage(to, { audio: buf, mimetype: mimetype || 'audio/ogg; codecs=opus', ptt: entry.ptt });
        case 'sticker':
            await sock.sendMessage(to, { text: caption, mentions });
            return sock.sendMessage(to, { sticker: buf });
        case 'document':
            return sock.sendMessage(to, {
                document: buf,
                caption,
                mentions,
                mimetype: mimetype || 'application/octet-stream',
                fileName: entry.fileName || path.basename(entry.mediaPath),
            });
    }
}

async function handleMessageRevocation(sock, revocationMessage) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return;

        const messageId = revocationMessage.message.protocolMessage.key.id;
        const deletedByRaw = revocationMessage.key.participant || revocationMessage.participant || revocationMessage.key.remoteJid;
        const deletedBy = realJid(revocationMessage.key) || deletedByRaw;
        const ownerJid = jidNormalizedUser(sock.user.id);

        if (revocationMessage.key.fromMe) return;

        const original = messageStore.get(messageId);
        if (!original) return;
        if (original.fromMe) {
            messageStore.delete(messageId);
            return;
        }

        const sender = original.senderAlt || original.sender;
        const senderName = sender.split('@')[0];
        let groupName = '';
        if (original.group) {
            try {
                groupName = (await sock.groupMetadata(original.group)).subject;
            } catch {
                groupName = original.group;
            }
        }

        const time = new Date().toLocaleString('en-GB', {
            timeZone: 'Africa/Harare',
            hour12: true,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });

        let text = `🔰 JINU-II BETA antidelete report 🔰

🗑️ Deleted by: @${deletedBy.split('@')[0]}
👤 Sender: @${senderName}
🕒 Time: ${time}`;
        if (groupName) text += `\n👥 Group: ${groupName}`;
        if (original.mediaType) text += `\n🗂️ Type: ${original.mediaType}${original.viewOnce ? ' (view-once)' : ''}`;
        if (original.content) text += `\n\n💬 Message:\n${original.content}`;
        if (original.failed && !original.mediaPath) text += `\n\n⚠️ Media not saved: ${original.failed}`;
        text += `\n\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        const mentions = [...new Set([deletedBy, sender])];

        if (original.mediaType && original.mediaPath && fs.existsSync(original.mediaPath)) {
            try {
                await sendRecovered(sock, ownerJid, original, text, mentions);
            } catch (err) {
                await sock.sendMessage(ownerJid, { text: text + `\n\n⚠️ Failed to send media: ${err.message}`, mentions });
            }
            try {
                fs.unlinkSync(original.mediaPath);
            } catch {}
        } else {
            await sock.sendMessage(ownerJid, { text, mentions });
        }

        messageStore.delete(messageId);
    } catch (err) {
        console.error('handleMessageRevocation error:', err);
    }
}

const _m = { handleAntideleteCommand, handleMessageRevocation, storeMessage };

module.exports = Object.assign({}, { handleMessageRevocation: _m.handleMessageRevocation, storeMessage: _m.storeMessage });
