const fs = require('fs');
const path = require('path');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'clearsession', alias: ['clearsesi'], category: 'Owner', use: '.clearsession', owner: true, filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await _m(sock, chatId, message);
    }
);

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

async function clearSessionCommand(sock, chatId, msg) {
    try {
        if (!msg.key.fromMe) {
            await sock.sendMessage(chatId, {
                text: `❌ Access denied

This command is for *owner only!*

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const sessionDir = path.join(__dirname, '../../session');

        if (!fs.existsSync(sessionDir)) {
            await sock.sendMessage(chatId, {
                text: `❌ Session not found

Session directory is missing.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        let filesCleared = 0;
        let errors = 0;
        let errorDetails = [];

        await sock.sendMessage(chatId, {
            text: `🔍 Session optimization

Cleaning up session files...

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });

        const files = fs.readdirSync(sessionDir);
        let appStateSyncCount = 0;
        let preKeyCount = 0;

        for (const file of files) {
            if (file.startsWith('app-state-sync-')) appStateSyncCount++;
            if (file.startsWith('pre-key-')) preKeyCount++;
        }

        for (const file of files) {
            if (file === 'creds.json') continue;
            try {
                fs.unlinkSync(path.join(sessionDir, file));
                filesCleared++;
            } catch (error) {
                errors++;
                errorDetails.push(`• ${file}: ${error.message}`);
            }
        }

        const summary = `✅ Session cleared

📊 Stats:
  • Files cleared: ${filesCleared}
  • App-state sync: ${appStateSyncCount}
  • Pre-key files: ${preKeyCount}
${errors > 0 ? `\n⚠️ Errors: ${errors}\n${errorDetails.map((e) => `  ${e}`).join('\n')}` : ''}
_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, { text: summary, ...channelInfo });
    } catch (error) {
        console.error('❌ Error in clearsession command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to clear session files.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

const _m = clearSessionCommand;
