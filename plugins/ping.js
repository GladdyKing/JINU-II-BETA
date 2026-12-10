const settings = require('../settings');

Gladdy({
    name: 'ping',
    category: 'General',
    desc: 'Check bot response speed',
    usage: '.ping',
    handler: async (sock, m, { chatId, channelInfo }) => {
        const start = Date.now();
        await sock.sendMessage(chatId, { react: { text: '🏓', key: m.key } }).catch(() => {});
        const ping = Date.now() - start;

        const uptime = process.uptime();
        const h = Math.floor(uptime / 3600);
        const min = Math.floor((uptime % 3600) / 60);
        const sec = Math.floor(uptime % 60);
        const ram = (process.memoryUsage().rss / 1024 / 1024).toFixed(0);

        await sock.sendMessage(
            chatId,
            {
                text:
                    '\u2063' +
                    `╭──〔 🤖 ʙᴏᴛ ꜱᴛᴀᴛᴜꜱ 〕──\n` +
                    `│\n` +
                    `├─ 🚀 *ᴘɪɴɢ:* ${ping} ms\n` +
                    `├─ ⏱️ *ᴜᴘᴛɪᴍᴇ:* ${h}ʜ ${min}ᴍ ${sec}ꜱ\n` +
                    `├─ 💾 *ʀᴀᴍ:* ${ram} ᴍʙ\n` +
                    `├─ 🔖 *ᴠᴇʀsɪᴏɴ:* v${settings.version}\n` +
                    `│\n` +
                    `╰──〔 ⚙️ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ 〕──`,
                ...channelInfo,
            },
            { quoted: m }
        );
    },
});
