const moment = require('moment-timezone');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const { panel } = require('../../lib/ui');
const { Gladdy } = require('../../lib/command');

Gladdy(
    {
        pattern: 'github',
        alias: ['git', 'sc', 'script', 'repo'],
        category: 'GitHub',
        use: '.github | .git | .sc | .script | .repo',
        filename: __filename,
    },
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

async function githubCommand(sock, chatId, message) {
    try {
        const res = await fetch('https://api.github.com/repos/GladdyKing/JINU-II-BETA');
        if (!res.ok) throw new Error('Error fetching repository data');
        const json = await res.json();

        const caption = panel('🧠', 'GitHub repo info', [
            `📦 *Name:* ${json.name}`,
            `👁️ *Watchers:* ${json.watchers_count}`,
            `📐 *Size:* ${(json.size / 1024).toFixed(2)} MB`,
            `🕒 *Updated:* ${moment(json.updated_at).format('DD/MM/YY - HH:mm:ss')}`,
            `🍴 *Forks:* ${json.forks_count}`,
            `⭐ *Stars:* ${json.stargazers_count}`,
            `🔗 *URL:* ${json.html_url}`,
        ]);

        const imgPath = path.join(__dirname, '../../assets/bot_image.jpg');
        const imgBuffer = fs.readFileSync(imgPath);

        await sock.sendMessage(chatId, { image: imgBuffer, caption, ...channelInfo }, { quoted: message });
    } catch (error) {
        console.error('❌ Error fetching GitHub repo:', error);
        await sock.sendMessage(
            chatId,
            { text: panel('⚠️', 'Error occurred', ['Failed to fetch repository information.', 'Please try again later.']), ...channelInfo },
            { quoted: message }
        );
    }
}

const _m = githubCommand;
