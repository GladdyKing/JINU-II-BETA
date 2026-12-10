const settings = require('../../settings');
const fs = require('fs');
const path = require('path');
const { boxed, formatUptime, ramUsage } = require('../../lib/ui');
const { sendButtons } = require('../../lib/buttons');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'alive', category: 'General', desc: 'Check if the bot is online', use: '.alive', filename: __filename },
    async (_sock, _message, ctx) => {
        const text =
            '\u2063' +
            boxed('🟢', 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ ɪs ᴀʟɪᴠᴇ', [
                '',
                '📊 *sᴛᴀᴛᴜs:* ᴏɴʟɪɴᴇ',
                `🌐 *ᴍᴏᴅᴇ:* ${settings.commandMode || 'public'}`,
                `🔖 *ᴠᴇʀsɪᴏɴ:* v${settings.version}`,
                `⏱️ *ᴜᴘᴛɪᴍᴇ:* ${formatUptime(process.uptime())}`,
                `💾 *ʀᴀᴍ:* ${ramUsage()}`,
                '',
                '✨ *ꜰᴇᴀᴛᴜʀᴇs*',
                '➤ ɢʀᴏᴜᴘ ᴍᴀɴᴀɢᴇᴍᴇɴᴛ',
                '➤ ᴀɴᴛɪʟɪɴᴋ ᴘʀᴏᴛᴇᴄᴛɪᴏɴ',
                '➤ ꜰᴜɴ & ɢᴀᴍᴇs',
                '➤ ᴅᴏᴡɴʟᴏᴀᴅᴇʀs & ᴀɪ',
                '',
                '📌 ᴛʏᴘᴇ *.menu* ꜰᴏʀ ᴛʜᴇ ꜰᴜʟʟ ʟɪsᴛ',
                '',
            ]);
        const imgPath = path.join(__dirname, '../../assets/bot_image.jpg');
        const image = fs.existsSync(imgPath) ? fs.readFileSync(imgPath) : null;
        await sendButtons(
            ctx.sock,
            ctx.chatId,
            {
                text,
                image,
                footer: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ',
                buttons: [
                    { id: '.menu', text: '📜 Menu' },
                    { id: '.ping', text: '🏓 Ping' },
                    { id: '.owner', text: '👑 Owner' },
                ],
            },
            ctx.message
        );
    }
);
