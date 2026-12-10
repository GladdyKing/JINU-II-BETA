const fs = require('fs');
const path = require('path');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'cleartmp', category: 'Owner', use: '.cleartmp', owner: true, filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    await _m(sock, chatId, message);
});

const channelInfo = {
    contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: global.NL.jid, newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ', serverMessageId: -1 },
    },
};

function clearDirectory(dirPath) {
    try {
        if (!fs.existsSync(dirPath)) {
            return { success: false, message: `Directory not found: ${dirPath}` };
        }

        const files = fs.readdirSync(dirPath);
        let deletedCount = 0;

        for (const file of files) {
            try {
                fs.unlinkSync(path.join(dirPath, file));
                deletedCount++;
            } catch (err) {
                console.error(`❌ Error deleting ${file}:`, err);
            }
        }

        return { success: true, message: `🗑️ Cleared ${deletedCount} files in *${path.basename(dirPath)}*`, count: deletedCount };
    } catch (error) {
        console.error('❌ Error in clearDirectory:', error);
        return { success: false, message: `Failed to clear *${path.basename(dirPath)}*`, error: error.message };
    }
}

async function clearTmpDirectory() {
    const tmpDir = path.join(process.cwd(), 'tmp');
    const tempDir = path.join(process.cwd(), 'temp');

    const results = [clearDirectory(tmpDir), clearDirectory(tempDir)];
    const success = results.every((r) => r.success);
    const totalDeleted = results.reduce((sum, r) => sum + (r.count || 0), 0);
    const message = results.map((r) => r.message).join('\n  ');

    return { success, message, count: totalDeleted };
}

async function clearTmpCommand(sock, chatId, msg) {
    try {
        if (!msg.key.fromMe) {
            await sock.sendMessage(chatId, {
                text: `❌ Access denied

Only the *owner* can use this command.

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            });
            return;
        }

        const result = await clearTmpDirectory();

        const response = result.success
            ? `✅ Temp cleared\n\n${result.message}\nTotal deleted: ${result.count} files\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`
            : `⚠️ Failure\n\n${result.message}\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, { text: response, ...channelInfo });
    } catch (error) {
        console.error('❌ Error in cleartmp command:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error occurred

Failed to clear temporary files.
Reason: ${error.message}

_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            ...channelInfo,
        });
    }
}

function startAutoClear() {
    clearTmpDirectory().then((result) => {
        if (!result.success) {
            console.error(`[Auto Clear] ${result.message}`);
        }
    });

    setInterval(
        async () => {
            const result = await clearTmpDirectory();
            if (!result.success) {
                console.error(`[Auto Clear] ${result.message}`);
            }
        },
        6 * 60 * 60 * 1000
    );
}

startAutoClear();

const _m = clearTmpCommand;

module.exports = Object.assign({}, { startAutoClear: _m.startAutoClear });
