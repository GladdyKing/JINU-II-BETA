const fs = require('fs');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'anticall', category: 'Owner', use: '.anticall <on/off>', owner: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m.anticallCommand(sock, chatId, message, userMessage.split(' ').slice(1).join(' '));
    }
);

const ANTICALL_PATH = './data/anticall.json';

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function readState() {
    try {
        if (!fs.existsSync(ANTICALL_PATH)) return { enabled: false };
        const raw = fs.readFileSync(ANTICALL_PATH, 'utf8');
        const data = JSON.parse(raw || '{}');
        return { enabled: !!data.enabled };
    } catch {
        return { enabled: false };
    }
}

function writeState(enabled) {
    try {
        if (!fs.existsSync('./data')) fs.mkdirSync('./data', { recursive: true });
        fs.writeFileSync(ANTICALL_PATH, JSON.stringify({ enabled: !!enabled }, null, 2));
    } catch {}
}

async function anticallCommand(sock, chatId, message, args) {
    const state = readState();
    const sub = (args || '').trim().toLowerCase();

    if (!sub || (sub !== 'on' && sub !== 'off' && sub !== 'status')) {
        await sock.sendMessage(
            chatId,
            {
                text: `📵 *Anticall control*

Usage:
  • *.Anticall on* — enable auto-block on incoming calls
  • *.Anticall off* — disable anticall feature
  • *.Anticall status* — check current status

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    if (sub === 'status') {
        await sock.sendMessage(
            chatId,
            {
                text: `📶 *Anticall status*

Current state: *${state.enabled ? 'On ✅' : 'Off ❌'}*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
        return;
    }

    const enable = sub === 'on';
    writeState(enable);
    await sock.sendMessage(
        chatId,
        {
            text: `🔒 *Anticall updated*

Status: *${enable ? 'Enabled ✅' : 'Disabled ❌'}*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        },
        { quoted: message }
    );
}

const _m = { anticallCommand, readState };

module.exports = Object.assign({}, { readState: _m.readState });
