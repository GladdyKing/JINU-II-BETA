const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'news', category: 'General', use: '.news', filename: __filename }, async (_sock, _message, ctx) => {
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

const _m = async function (sock, chatId, message) {
    try {
        const apiKey = 'dcd720a6f1914e2d9dba9790c188c08c';
        const response = await axios.get(`https://newsapi.org/v2/top-headlines?country=us&apiKey=${apiKey}`);
        const articles = response.data.articles.slice(0, 5);

        let newsMessage = `📰 Latest news headlines
`;

        articles.forEach((article, index) => {
            newsMessage += `\n${index + 1}. *${article.title}*\n  ${article.description || 'No description'}\n`;
        });

        newsMessage += `\n_🌐 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        await sock.sendMessage(chatId, { text: newsMessage, ...channelInfo }, { quoted: message });
    } catch (error) {
        console.error('❌ Error fetching news:', error);
        await sock.sendMessage(
            chatId,
            {
                text: `⚠️ News fetch error

Sorry, i could not fetch the latest news.
Please try again later.

_📰 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
                ...channelInfo,
            },
            { quoted: message }
        );
    }
};
