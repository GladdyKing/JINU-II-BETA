const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'extras.json');
const DEFAULT = { recording: false, antiedit: false, editpath: 'dm', autoapprove: {}, antistatus: {} };

function read() {
    try {
        return { ...DEFAULT, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
    } catch {
        return { ...DEFAULT };
    }
}
function write(d) {
    fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
const get = (k) => read()[k];
function set(k, v) {
    const d = read();
    d[k] = v;
    write(d);
    return d;
}

const unwrap = (m) => {
    let x = m;
    for (let i = 0; i < 4 && x; i++) x = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x;
    return x;
};
const bodyOf = (msg) => {
    const x = unwrap(msg) || {};
    return x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption || '';
};

async function onUpsert(sock, m) {
    if (!m?.message || !m.key?.remoteJid || m.key.remoteJid === 'status@broadcast') return;
    const cfg = read();

    const mode = cfg.antistatus?.[m.key.remoteJid];
    const isStatusMention = m.message.groupStatusMentionMessage || m.message.statusMentionMessage || m.message.protocolMessage?.type === 25;
    if (mode && isStatusMention && !m.key.fromMe && m.key.remoteJid.endsWith('@g.us')) {
        try {
            const sender = m.key.participant || '';
            const st = await require('./isAdmin')(sock, m.key.remoteJid, sender);
            if (!st.isSenderAdmin) {
                await sock.sendMessage(m.key.remoteJid, { delete: m.key });
                await sock.sendMessage(m.key.remoteJid, {
                    text: `🚫 @${sender.split('@')[0].split(':')[0]} status mentions are not allowed here.`,
                    mentions: [sender],
                });
                if (mode === 'kick') await sock.groupParticipantsUpdate(m.key.remoteJid, [sender], 'remove');
            }
        } catch {}
    }

    if (cfg.recording && !m.key.fromMe) {
        sock.sendPresenceUpdate('recording', m.key.remoteJid).catch(() => {});
        setTimeout(() => sock.sendPresenceUpdate('paused', m.key.remoteJid).catch(() => {}), 4000);
    }

    const edit = m.message.protocolMessage?.type === 14 || m.message.editedMessage;
    if (cfg.antiedit && edit && !m.key.fromMe) {
        try {
            const pm = m.message.protocolMessage || m.message.editedMessage?.message?.protocolMessage;
            const targetId = pm?.key?.id;
            const newText = bodyOf(pm?.editedMessage) || '';
            const store = require('./lightweight_store');
            const chat = m.key.remoteJid;
            const orig = (store.messages[chat] || []).find((x) => x.key?.id === targetId);
            const oldText = orig ? bodyOf(orig.message) : '(original not cached)';
            const who = (m.key.participant || chat).split('@')[0].split(':')[0];
            const to = cfg.editpath === 'chat' ? chat : sock.user.id.split(':')[0] + '@s.whatsapp.net';
            await sock.sendMessage(to, {
                text: `╭─「 ✏️ *ᴍᴇssᴀɢᴇ ᴇᴅɪᴛᴇᴅ* 」\n│ 👤 @${who}\n│ 🕘 *Before:* ${oldText}\n│ ✅ *After:* ${newText}\n╰──────────`,
                mentions: [m.key.participant || chat],
            });
        } catch {}
    }
}

async function onJoinRequest(sock, u) {
    if (!u || u.action !== 'created') return;
    const cfg = read();
    if (!cfg.autoapprove?.[u.id]) return;
    try {
        await sock.groupRequestParticipantsUpdate(u.id, [u.participant], 'approve');
    } catch {}
}

module.exports = { onUpsert, onJoinRequest, get, set, read, write };
