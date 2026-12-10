const { isWelcomeOn, isGoodByeOn, getWelcome, getGoodbye } = require('./index');

const WELCOME = `╭━━━〔 🎉 *ᴡᴇʟᴄᴏᴍᴇ* 🎉 〕━━━⬣
┃
┃ 👋 Hey {user}
┃ 🏰 *Group:* {group}
┃ 👥 *Members:* {count}
┃
┣━━〔 📜 *ᴀʙᴏᴜᴛ ᴜs* 〕
{description}
┃
┃ ✨ Enjoy your stay, legend!
╰━━━〔 ⚡ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ 〕━━━⬣`;

const GOODBYE = `╭━━━〔 🚪 *ɢᴏᴏᴅʙʏᴇ* 🚪 〕━━━⬣
┃
┃ 💨 {user} has left the building
┃ 🏰 *Group:* {group}
┃ 👥 *Members left:* {count}
┃
┃ 🕊️ Safe travels, we wish you well.
╰━━━〔 ⚡ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ 〕━━━⬣`;

const pick = (saved, oldPhrase, fresh) => (!saved || saved.includes(oldPhrase) ? fresh : saved);

async function announce(sock, groupId, participants, template) {
    const meta = await sock.groupMetadata(groupId).catch(() => ({}));
    for (const p of participants) {
        const jid = typeof p === 'string' ? p : p?.id;
        if (!jid) continue;
        const values = {
            user: `@${jid.split('@')[0]}`,
            group: meta.subject || 'this group',
            count: meta.participants?.length ?? '?',
            description: (meta.desc?.toString() || 'No description')
                .split('\n')
                .map((l) => `┃ ${l}`)
                .join('\n'),
        };
        const text =
            (/^╭/.test(template) ? '\u2063' : '') +
            template.replace(/\{(user|group|description|count)\}/gi, (_, k) => values[k.toLowerCase()]);
        await sock.sendMessage(groupId, { text, mentions: [jid] });
    }
}

async function handleJoinEvent(sock, groupId, participants) {
    if (!(await isWelcomeOn(groupId))) return;
    const template = pick(await getWelcome(groupId), 'Welcome to the JINU-II BETA realm', WELCOME);
    await announce(sock, groupId, participants, template);
}

async function handleLeaveEvent(sock, groupId, participants) {
    if (!(await isGoodByeOn(groupId))) return;
    const template = pick(await getGoodbye(groupId), 'exiled from the JINU-II BETA realm', GOODBYE);
    await announce(sock, groupId, participants, template);
}

module.exports = { handleJoinEvent, handleLeaveEvent };
