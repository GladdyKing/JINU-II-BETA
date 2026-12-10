const settings = require('../../settings');
const fs = require('fs');
const path = require('path');
const { BOT, formatUptime, ramUsage } = require('../../lib/ui');
const pluginLoader = require('../../lib/pluginLoader');
const { sendButtons } = require('../../lib/buttons');
const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'menu',
        alias: ['help', 'bot', 'list'],
        category: 'General',
        desc: 'Show all commands',
        use: '.help | .menu',
        filename: __filename,
    },
    async (_sock, _message, ctx) => {
        const caption = buildMenu(ctx.pushName || 'Guest');
        const imgPath = path.join(__dirname, '../../assets/bot_image.jpg');
        await sendButtons(
            ctx.sock,
            ctx.chatId,
            {
                text: caption,
                image: fs.existsSync(imgPath) ? fs.readFileSync(imgPath) : null,
                footer: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ',
                buttons: [
                    { id: '.ping', text: '🏓 Ping' },
                    { id: '.alive', text: '🟢 Alive' },
                    { id: '.owner', text: '👑 Owner' },
                ],
            },
            ctx.message
        );
    }
);

function buildMenu(name) {
    const cats = pluginLoader.menu();
    const total = cats.reduce((n, c) => n + c[2].length, 0);
    const header =
        `\u2063╭─────〔 🤖 *${BOT}* 〕─────\n` +
        `│\n` +
        `│ 👤 *ᴜsᴇʀ:* ${name}\n` +
        `│ 🌐 *ᴍᴏᴅᴇ:* ${settings.commandMode || 'public'}\n` +
        `│ ✨ *ᴘʀᴇꜰɪx:* .\n` +
        `│ 📦 *ᴄᴏᴍᴍᴀɴᴅs:* ${total}\n` +
        `│ ⏱️ *ᴜᴘᴛɪᴍᴇ:* ${formatUptime(process.uptime())}\n` +
        `│ 💾 *ʀᴀᴍ:* ${ramUsage()}\n` +
        `│ 🔖 *ᴠᴇʀsɪᴏɴ:* v${settings.version}\n` +
        `│\n` +
        `╰─── 📖 _ᴛʏᴘᴇ ᴀ ᴄᴏᴍᴍᴀɴᴅ ᴛᴏ ᴜsᴇ ɪᴛ_ ───\n`;

    const sections = cats
        .map(([emoji, title, cmds]) => `\n╭─〔 ${emoji} *${title}* 〕\n` + cmds.map((c) => `│ ➤ ${c}`).join('\n') + `\n╰────────────`)
        .join('\n');

    return header + sections + `\n\n⚡ _ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT} • ${settings.botOwner}_`;
}
