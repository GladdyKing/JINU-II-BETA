const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy(
    { pattern: 'apk', alias: ['modapk'], category: 'Downloader', use: '.apk <apk name>', filename: __filename },
    async (_sock, _message, ctx) => {
        const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
        await ctx.react('📦');
        await new Promise((r) => setTimeout(r, 500));
        await _m(sock, chatId, message);
    }
);

async function apkCommand(sock, chatId, message) {
    try {
        const userMessage = message.message.conversation || message.message.extendedTextMessage?.text || '';
        const appName = userMessage.split(' ').slice(1).join(' ');

        if (!appName) {
            await sock.sendMessage(chatId, { text: '⚠️ Please provide an app name. Example: `.apk whatsapp`' }, { quoted: message });
            return;
        }

        await sock.sendMessage(chatId, { react: { text: '⏳', key: message.key } });

        const response = { data: { status: 200, result: null } };
        try {
            const r = await axios.get('https://ws75.aptoide.com/api/7/apps/search', {
                params: { query: appName, limit: 1 },
                timeout: 20000,
                headers: { 'User-Agent': 'Mozilla/5.0' },
            });
            const app = r.data?.datalist?.list?.[0];
            if (app?.file?.path) {
                response.data.result = {
                    name: app.name,
                    lastup: String(app.updated || app.modified || '').slice(0, 10) || 'N/A',
                    package: app.package,
                    size: app.file.filesize ? (app.file.filesize / 1048576).toFixed(1) + ' MB' : 'N/A',
                    icon: app.icon,
                    dllink: app.file.path,
                };
            }
        } catch (e) {
            console.error('[apk] aptoide:', e.message);
        }

        if (!response.data.result) {
            await sock.sendMessage(chatId, { text: '❌ Unable to find the APK. Please try again later.' }, { quoted: message });
            return;
        }

        const { name, lastup, package, size, icon, dllink } = response.data.result;

        await sock.sendMessage(
            chatId,
            {
                image: { url: icon },
                caption: `📦 JINU-II BETA download
Name: *${name}*
Status: downloading... ⏳
_😏ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            },
            { quoted: message }
        );
        const apkResponse = await axios.get(dllink, { responseType: 'arraybuffer' });
        if (!apkResponse.data) {
            await sock.sendMessage(chatId, { text: '❌ Failed to download the APK. Please try again later.' }, { quoted: message });
            return;
        }

        const apkBuffer = Buffer.from(apkResponse.data, 'binary');

        const details = `📦JINU-II BETA APK dl📦

📛 Name :  ${name}
📅 Last update:  ${lastup}
📦 Package: ${package}
⚖️ Size: ${size}

🇿🇼Enjoy: 
You chose JINU-II BETA ,enjoy the vibe😎

_📦 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_

> Created by davison gladson`;

        await sock.sendMessage(
            chatId,
            { document: apkBuffer, mimetype: 'application/vnd.android.package-archive', fileName: `${name}.apk`, caption: details },
            { quoted: message }
        );

        await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } });
    } catch (error) {
        console.error('❌ Error in apkCommand:', error);

        await sock.sendMessage(chatId, { text: '❌ Unable to fetch APK details. Please try again later.' }, { quoted: message });

        await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } });
    }
}

const _m = apkCommand;
