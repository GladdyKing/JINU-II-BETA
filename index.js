try {
    require('dns').setDefaultResultOrder('ipv4first');
} catch {}
try {
    require('net').setDefaultAutoSelectFamilyAttemptTimeout?.(3000);
} catch {}
try {
    require('net').setDefaultAutoSelectFamily?.(false);
} catch {}
try {
    const https = require('https');
    const http = require('http');
    https.globalAgent = new https.Agent({ family: 4, keepAlive: true, timeout: 30000 });
    http.globalAgent = new http.Agent({ family: 4, keepAlive: true, timeout: 30000 });
    const axios = require('axios');
    axios.defaults.httpsAgent = https.globalAgent;
    axios.defaults.httpAgent = http.globalAgent;
} catch {}
(function ensureDeps() {
    const fs = require('fs');
    const path = require('path');
    const { execSync } = require('child_process');
    const marker = path.join(__dirname, 'node_modules', '@hapi', 'boom');
    if (fs.existsSync(marker)) return;
    console.log('📦 Dependencies missing — installing now (first start only, may take a few minutes)...');
    const cmds = [
        'npm install --legacy-peer-deps --allow-git=all --allow-remote=all --no-audit --no-fund',
        'npm install --force --allow-git=all --allow-remote=all --no-audit --no-fund',
    ];
    for (const cmd of cmds) {
        try {
            execSync(cmd, { cwd: __dirname, stdio: 'inherit' });
            if (fs.existsSync(marker)) {
                console.log('✅ Dependencies installed');
                return;
            }
        } catch (e) {
            console.log('⚠️ Install attempt failed:', cmd);
        }
    }
    console.log('❌ Auto-install failed. Run "npm install --legacy-peer-deps" in the terminal.');
    process.exit(1);
})();

require('./settings');
const { Boom } = require('@hapi/boom');
const fs = require('fs');
const chalk = require('chalk');
const FileType = require('file-type');
const path = require('path');
const axios = require('axios');
require('./lib/channels');
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main');
const { handleAntibotDetection } = require('./plugins/admin/antibot');
const PhoneNumber = require('awesome-phonenumber');
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif');
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await, sleep, reSize } = require('./lib/myfunc');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    generateForwardMessageContent,
    prepareWAMessageMedia,
    generateWAMessageFromContent,
    generateMessageID,
    downloadContentFromMessage,
    jidDecode,
    proto,
    jidNormalizedUser,
    makeCacheableSignalKeyStore,
    delay,
} = require('./lib/baileys');
const NodeCache = require('node-cache');
const pino = require('pino');
const readline = require('readline');
const { parsePhoneNumber } = require('libphonenumber-js');
const { rmSync, existsSync } = require('fs');
const { join } = require('path');

const store = require('./lib/lightweight_store');
const groupMetaCache = require('./lib/cache').gm;

store.readFromFile();
const settings = require('./settings');
try {
    Object.assign(settings, require('./data/botsettings.json'));
} catch {}
for (const [key, name] of Object.entries({
    ownerNumber: 'OWNER_NUMBER',
    pairNumber: 'PAIR_NUMBER',
    mongoUri: 'MONGO_URI',
    geminiApiKey: 'GEMINI_API_KEY',
    groqApiKey: 'GROQ_API_KEY',
    giphyApiKey: 'GIPHY_API_KEY',
    removebgApiKey: 'REMOVEBG_API_KEY',
    mediaApiKey: 'MEDIA_API_KEY',
    princeApiKey: 'PRINCE_API_KEY',
}))
    if (process.env[name]) settings[key] = process.env[name];
const log = require('./lib/logger');
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 30000);

setInterval(() => {
    if (global.gc) {
        global.gc();
        console.log('🧹 Garbage collection completed');
    }
}, 60000);

let _ramStrikes = 0;
setInterval(() => {
    const limit = Number(process.env.RAM_LIMIT_MB) || settings.ramLimitMb || 700;
    const used = process.memoryUsage().rss / 1024 / 1024;
    _ramStrikes = used > limit ? _ramStrikes + 1 : 0;
    if (_ramStrikes >= 3) {
        console.log(`⚠️ RAM too high (${used.toFixed(0)}MB > ${limit}MB for 90s), restarting bot...`);
        process.exit(1);
    }
}, 30000);

let phoneNumber = String(process.env.PAIR_NUMBER || settings.pairNumber || '').replace(/[^0-9]/g, '');

global.botname = 'JINU-II BETA';
global.themeemoji = '•';
const pairingCode = !process.argv.includes('--qr');
const useMobile = process.argv.includes('--mobile');

const rl = process.stdin.isTTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
const question = (text) => {
    if (rl) {
        return new Promise((resolve) => rl.question(text, resolve));
    } else {
        return Promise.resolve(settings.ownerNumber || phoneNumber);
    }
};

const followSock = (s) => ({
    newsletterFollow: async (jid) => {
        try {
            return await s.newsletterFollow(jid);
        } catch (e) {
            return s.newsletterFollow(String(jid).replace(/\.whatsapp\.net$/, ''));
        }
    },
});

let _bannerShown = false;
let _gen = 0;
let _sock = null;
let _retries = 0;
setTimeout(() => {
    try {
        require('./lib/api').ensureYtdlp().catch(() => {});
    } catch {}
}, 15000);

async function startXeonBotInc() {
    const myGen = ++_gen;
    if (_sock) {
        try {
            _sock.ws?.close();
        } catch {}
        _sock = null;
    }
    try {
        if (!_bannerShown) {
            _bannerShown = true;
            log.boot(settings.version);
            log.stage('🗄️', 'Store', 'ready');
            log.stage(
                '🔐',
                'Session',
                fs.existsSync('./session/creds.json')
                    ? 'restored'
                    : require('./lib/sessionId').hasEnvId()
                      ? 'restoring from SESSION_ID'
                      : 'new — pairing required'
            );
        }
        let { version } = await Promise.race([
            fetchLatestBaileysVersion().catch(() => ({})),
            new Promise((r) => setTimeout(() => r({}), 5000)),
        ]);
        const restoredFromId = require('./lib/sessionId').restore();
        if (restoredFromId) log.stage('🔑', 'Session ID', 'restored from SESSION_ID');
        const { state, saveCreds } = await useMultiFileAuthState(`./session`);
        const freshPair = !state.creds.registered;
        const msgRetryCounterCache = new NodeCache();

        // WhatsApp only delivers view-once media to a non-web identity (a web identity gets an empty
        // stub with no media key, so .vv can never open it). Pairing codes need the web identity, so a
        // NEW pairing uses Ubuntu/Chrome and every login after that announces Android.
        // Set WA_BROWSER=web to turn the Android switch off.
        const _Browsers = require('./lib/baileys').Browsers;
        const androidOk = typeof _Browsers?.android === 'function';
        const wantAndroid = process.env.WA_BROWSER !== 'web' && androidOk && !freshPair;
        if (!androidOk) console.warn('[identity] Browsers.android is missing in this Baileys build - .vv cannot receive view-once media.');
        log.stage('📱', 'Identity', wantAndroid ? 'Android (Chrome)' : 'Ubuntu/Chrome (web)');
        const XeonBotInc = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: !pairingCode,
            browser: wantAndroid ? _Browsers.android('Chrome') : ['Ubuntu', 'Chrome', '20.0.04'],
            auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' }).child({ level: 'fatal' })) },
            markOnlineOnConnect: false,
            generateHighQualityLinkPreview: true,
            cachedGroupMetadata: async (jid) => groupMetaCache.get(jid),
            // full history sync is heavy on small hosts (memory); set SYNC_FULL_HISTORY=false to disable
            syncFullHistory: process.env.SYNC_FULL_HISTORY !== 'false',
            getMessage: async (key) => {
                let jid = jidNormalizedUser(key.remoteJid);
                let msg = await store.loadMessage(jid, key.id);
                return msg?.message || '';
            },
            msgRetryCounterCache,
            defaultQueryTimeoutMs: 60000,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 30000,
            retryRequestDelayMs: 500,
        });
        _sock = XeonBotInc;
        XeonBotInc.__identity = wantAndroid ? 'Android' : 'Web (Ubuntu/Chrome)';
        const _rawGroupMetadata = XeonBotInc.groupMetadata.bind(XeonBotInc);
        XeonBotInc.groupMetadata = async (jid) => {
            const hit = groupMetaCache.get(jid);
            if (hit) return hit;
            const meta = await _rawGroupMetadata(jid);
            groupMetaCache.set(jid, meta);
            return meta;
        };
        XeonBotInc.ev.on('groups.update', (u) => {
            for (const g of u || []) if (g?.id) groupMetaCache.del(g.id);
        });
        XeonBotInc.ev.on('group-participants.update', (u) => {
            if (u?.id) groupMetaCache.del(u.id);
        });
        require('./lib/fakeQuote').applyFakeQuote(XeonBotInc);

        XeonBotInc.ev.on('creds.update', saveCreds);

        const _rawSend = XeonBotInc.sendMessage.bind(XeonBotInc);
        const _rawRelay = XeonBotInc.relayMessage.bind(XeonBotInc);
        XeonBotInc.relayMessage = (...args) => {
            global.__sentCount = (global.__sentCount || 0) + 1;
            return _rawRelay(...args);
        };
        XeonBotInc.sendMessage = (jid, content, options) => {
            global.__sentCount = (global.__sentCount || 0) + 1;
            try {
                if (content && content.contextInfo) {
                    const { isForwarded, forwardingScore, forwardedNewsletterMessageInfo, ...cleanCtx } = content.contextInfo;
                    content = { ...content, contextInfo: cleanCtx };
                }
            } catch {}
            return _rawSend(jid, content, options);
        };
        if (!global.__pluginsLoaded) {
            global.__pluginsLoaded = true;
            const pl = require('./lib/pluginLoader');
            pl.loadAll();
            pl.watch();
            const st = pl.stats();
            log.stage('🔌', 'Plugins', `${st.loaded} loaded · ${st.failed} failed`);
        }
        require('./lib/plainify').applyPlainify(XeonBotInc);
        require('./lib/channels').applyChannelGuard(XeonBotInc);

        store.bind(XeonBotInc.ev);
        XeonBotInc.ev.on('messages.update', (u) => require('./lib/edits').onUpdate(u));

        XeonBotInc.ev.on('messages.upsert', async (chatUpdate) => {
            try {
                for (const m of chatUpdate.messages || []) {
                    try {
                        require('./lib/extras').onUpsert(XeonBotInc, m);
                    } catch {}
                    try {
                        require('./lib/edits').onUpsert(m);
                    } catch {}
                    if (m?.message)
                        require('./lib/viewOnce')
                            .capture(XeonBotInc, m)
                            .then((entry) => {
                                if (entry) {
                                    require('./plugins/general/antivv')
                                        .onViewOnce(XeonBotInc, m, entry)
                                        .catch(() => {});
                                    require('./plugins/general/autovv')
                                        .onViewOnce(XeonBotInc, m, entry)
                                        .catch((e) => console.log('[autovv]', e && e.message));
                                }
                            })
                            .catch(() => {});
                }
                const mek = chatUpdate.messages[0];
                if (mek.key && mek.key.remoteJid === 'status@broadcast') {
                    await handleStatus(XeonBotInc, chatUpdate);
                    return;
                }
                if (!mek.message) return;
                mek.message = Object.keys(mek.message)[0] === 'ephemeralMessage' ? mek.message.ephemeralMessage.message : mek.message;
                const _logged = await log.incoming(XeonBotInc, mek);
                try {
                    let tm = mek.message;
                    const WRAP = [
                        'ephemeralMessage',
                        'viewOnceMessage',
                        'viewOnceMessageV2',
                        'viewOnceMessageV2Extension',
                        'documentWithCaptionMessage',
                        'deviceSentMessage',
                        'editedMessage',
                    ];
                    for (let i = 0; i < 5 && tm; i++) {
                        const k = Object.keys(tm)[0];
                        if (WRAP.includes(k) && tm[k]?.message) tm = tm[k].message;
                        else break;
                    }
                    const irm = tm?.interactiveResponseMessage;
                    const brm = tm?.buttonsResponseMessage;
                    const trm = tm?.templateButtonReplyMessage;
                    const lrm = tm?.listResponseMessage;
                    let tapped = null;
                    if (irm) {
                        const raw = irm.nativeFlowResponseMessage?.paramsJson;
                        try {
                            tapped = raw ? JSON.parse(raw).id || null : null;
                        } catch {}
                        if (!tapped) console.log('[tap] interactive reply with no id:', JSON.stringify(irm).slice(0, 300));
                    } else if (brm) tapped = brm.selectedButtonId;
                    else if (trm) tapped = trm.selectedId;
                    else if (lrm) tapped = lrm.singleSelectReply?.selectedRowId;
                    if (tapped) {
                        console.log('[tap] button pressed ->', String(tapped).slice(0, 80));
                        mek.message = { conversation: String(tapped) };
                        chatUpdate.type = 'notify';
                    }
                } catch (e) {
                    console.log('[tap] handler error:', e?.message || e);
                }
                if (!XeonBotInc.public && !mek.key.fromMe && chatUpdate.type === 'notify') {
                    const isGroup = mek.key?.remoteJid?.endsWith('@g.us');
                    if (!isGroup) return;
                }
                if (mek.key?.remoteJid?.endsWith('@g.us') && !mek.key.fromMe) {
                    try {
                        await handleAntibotDetection(XeonBotInc, mek);
                    } catch (abErr) {
                        console.error('[antibot] upsert hook:', abErr?.message || abErr);
                    }
                }
                if (mek.key.id.startsWith('BAE5') && mek.key.id.length === 16) return;

                if (XeonBotInc?.msgRetryCounterCache) {
                    XeonBotInc.msgRetryCounterCache.clear();
                }

                try {
                    const _cmd = log.commandOf(mek);
                    const _before = global.__sentCount || 0;
                    await handleMessages(XeonBotInc, chatUpdate, true);
                    if (_logged && _cmd) log.executed();
                    if (_logged && (global.__sentCount || 0) > _before) log.responseSent();
                } catch (err) {
                    log.failed(String(err?.message || err).slice(0, 80));
                    console.error('Error in handleMessages:', err);
                    if (mek.key && mek.key.remoteJid) {
                        await XeonBotInc.sendMessage(mek.key.remoteJid, {
                            text: '❌ An error occurred while processing your message.',
                            contextInfo: {
                                forwardingScore: 1,
                                isForwarded: true,
                                forwardedNewsletterMessageInfo: {
                                    newsletterJid: global.NL.short,
                                    newsletterName: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ',
                                    serverMessageId: -1,
                                },
                            },
                        }).catch(console.error);
                    }
                }
            } catch (err) {
                console.error('Error in messages.upsert:', err);
            }
        });

        XeonBotInc.decodeJid = (jid) => {
            if (!jid) return jid;
            if (/:\d+@/gi.test(jid)) {
                let decode = jidDecode(jid) || {};
                return (decode.user && decode.server && decode.user + '@' + decode.server) || jid;
            } else return jid;
        };

        XeonBotInc.ev.on('contacts.update', (update) => {
            for (let contact of update) {
                let id = XeonBotInc.decodeJid(contact.id);
                if (store && store.contacts) store.contacts[id] = { id, name: contact.notify };
            }
        });

        XeonBotInc.getName = (jid, withoutContact = false) => {
            id = XeonBotInc.decodeJid(jid);
            withoutContact = XeonBotInc.withoutContact || withoutContact;
            let v;
            if (id.endsWith('@g.us'))
                return new Promise(async (resolve) => {
                    v = store.contacts[id] || {};
                    if (!(v.name || v.subject)) v = XeonBotInc.groupMetadata(id) || {};
                    resolve(v.name || v.subject || PhoneNumber('+' + id.replace('@s.whatsapp.net', '')).getNumber('international'));
                });
            else
                v =
                    id === '0@s.whatsapp.net'
                        ? { id, name: 'WhatsApp' }
                        : id === XeonBotInc.decodeJid(XeonBotInc.user.id)
                          ? XeonBotInc.user
                          : store.contacts[id] || {};
            return (
                (withoutContact ? '' : v.name) ||
                v.subject ||
                v.verifiedName ||
                PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
            );
        };

        XeonBotInc.public = true;

        XeonBotInc.serializeM = (m) => smsg(XeonBotInc, m, store);

        let pairingRequested = false;
        let pairingAttempts = 0;
        const requestCode = async () => {
            if (!pairingCode || XeonBotInc.authState.creds.registered || pairingRequested) return;
            pairingRequested = true;
            if (useMobile) throw new Error('Cannot use pairing code with mobile api');

            let number = String(global.phoneNumber || phoneNumber || '');
            if (!number && rl) {
                number = await question(
                    chalk.bgBlack(
                        chalk.greenBright(
                            `Please type your WhatsApp number 😍\nFormat: 263XXXXXXXXX (country code, without + or spaces) : `
                        )
                    )
                );
            }
            if (!number) number = String(settings.ownerNumber || '');
            number = number.replace(/[^0-9]/g, '');

            const pn = require('awesome-phonenumber');
            if (!number || !pn('+' + number).isValid()) {
                console.log(
                    chalk.red(
                        'Invalid phone number. Use the full international number (e.g. 263XXXXXXXXX) without + or spaces. Set pairNumber in settings.js.'
                    )
                );
                process.exit(1);
            }

            const attempt = async () => {
                pairingAttempts++;
                try {
                    let code = await XeonBotInc.requestPairingCode(number);
                    code = code?.match(/.{1,4}/g)?.join('-') || code;
                    console.log(chalk.black(chalk.bgGreen(` Your Pairing Code : `)), chalk.black(chalk.white(` ${code} `)));
                    console.log(
                        chalk.yellow(
                            `\nPlease enter this code in your WhatsApp app:\n1. Open WhatsApp\n2. Go to Settings > Linked Devices\n3. Tap "Link a Device"\n4. Tap "Link with phone number instead"\n5. Enter the code shown above`
                        )
                    );
                } catch (error) {
                    console.error('Error requesting pairing code:', error?.message || error);
                    if (pairingAttempts < 5 && !XeonBotInc.authState.creds.registered) {
                        console.log(chalk.yellow(`Retrying pairing code (${pairingAttempts}/5) in 5s...`));
                        await delay(5000);
                        return attempt();
                    }
                    console.log(chalk.red('Failed to get pairing code. Check the phone number and restart the bot.'));
                }
            };
            await delay(3000);
            await attempt();
        };

        XeonBotInc.ev.on('connection.update', async (s) => {
            if (myGen !== _gen) return;
            const { connection, lastDisconnect, qr } = s;

            if (qr && !pairingCode) {
                log.info('QR CODE GENERATED — SCAN WITH WHATSAPP');
            }
            if ((qr || connection === 'connecting') && pairingCode) {
                requestCode().catch((e) => console.error('Pairing error:', e?.message || e));
            }

            if (connection === 'connecting') {
                log.info('CONNECTING TO WHATSAPP...');
            }

            if (connection == 'open') {
                _retries = 0;
                log.connected({ user: XeonBotInc.user });
                try {
                    await delay(2000);
                    const botNumber = jidNormalizedUser(XeonBotInc.user.id);
                    const up = process.uptime();
                    const uh = Math.floor(up / 3600),
                        um = Math.floor((up % 3600) / 60),
                        us = Math.floor(up % 60);
                    const ownerNum = String(settings.ownerNumber || botNumber.split('@')[0]);
                    const maskedOwner = ownerNum.length > 6 ? ownerNum.slice(0, 3) + '••••••' + ownerNum.slice(-3) : ownerNum;
                    const ramMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(0);
                    const cmdCount = require('./lib/pluginLoader').count();
                    const { panel } = require('./lib/ui');
                    const startText = panel('⚡', 'JINU-II BETA is online', [
                        `✅ *ʟɪɴᴋᴇᴅ ᴀs:* ${XeonBotInc.user?.name || 'Owner'}`,
                        `🌐 *ᴍᴏᴅᴇ:* ${settings.commandMode || 'public'}`,
                        `✨ *ᴘʀᴇꜰɪx:* .`,
                        `📦 *ᴄᴏᴍᴍᴀɴᴅs:* ${cmdCount}`,
                        `👑 *ᴏᴡɴᴇʀ:* ${maskedOwner}`,
                        `💾 *ʀᴀᴍ:* ${ramMb} ᴍʙ`,
                        `⏱️ *ᴜᴘ:* ${uh}ʜ ${um}ᴍ ${us}ꜱ`,
                        `🕒 *ᴛɪᴍᴇ:* ${new Date().toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Africa/Harare',
                        })} (Harare)`,
                        `🔖 *ᴠᴇʀsɪᴏɴ:* v${settings.version}`,
                        '',
                        '📖 *ᴛᴀᴘ ᴍᴇɴᴜ ᴏʀ ᴛʏᴘᴇ* .ᴍᴇɴᴜ',
                    ]);
                    const imgFile = path.join(__dirname, 'assets', 'bot_image.jpg');
                    const startImg = fs.existsSync(imgFile) ? fs.readFileSync(imgFile) : null;
                    await require('./lib/buttons').sendButtons(XeonBotInc, botNumber, {
                        text: startText,
                        footer: 'ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ ᴠ2',
                        image: startImg,
                        buttons: [
                            { id: '.menu', text: '📜 Menu' },
                            { id: '.ping', text: '🏓 Ping' },
                        ],
                    });
                    log.stage('📨', 'Startup card', 'sent');
                } catch (error) {
                    log.stage('❌', 'Startup card', 'failed: ' + (error?.message || error));
                }

                if (freshPair) {
                    try {
                        const sid = require('./lib/sessionId').encode();
                        if (sid) {
                            const me = jidNormalizedUser(XeonBotInc.user.id);
                            console.log(chalk.green('SESSION_ID (keep secret):'), sid);
                            await XeonBotInc.sendMessage(me, { text: sid });
                            await XeonBotInc.sendMessage(me, { text: 'Save this as SESSION_ID on your host. Never share it.' });
                        }
                    } catch (e) {
                        console.log('[session] could not send SESSION_ID:', e?.message || e);
                    }
                }

                try {
                    const me = jidNormalizedUser(XeonBotInc.user.id);
                    await require('./lib/channels').followAll(followSock(XeonBotInc), path.join(__dirname, 'data', 'channel_followed.json'), me, (m) =>
                        log.stage('📢', 'Channel', m)
                    );
                } catch (error) {
                    log.stage('📢', 'Channel', 'auto-follow skipped (' + (error?.message || error) + ')');
                }

                require('./lib/subbot')
                    .resume()
                    .catch((e) => console.error('[subbot]', e.message));

                await delay(500);
                log.ready({
                    cmds: require('./lib/pluginLoader').count(),
                    ramMb: (process.memoryUsage().rss / 1024 / 1024).toFixed(0),
                    mode: settings.commandMode || 'public',
                });
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const errMsg = String(lastDisconnect?.error?.message || lastDisconnect?.error || '');
                const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
                const isConflict =
                    statusCode === DisconnectReason.connectionReplaced || statusCode === 440 || /conflict|replaced/i.test(errMsg);
                const shouldReconnect = !isLoggedOut && !isConflict;

                log.warn(`CONNECTION CLOSED (${statusCode || 'unknown'}) — RECONNECT: ${shouldReconnect ? 'YES' : 'NO'}`);

                if (isConflict) {
                    console.log(chalk.yellow('⚠️ Session conflict: another device/instance connected.'));
                    console.log(chalk.yellow('   Stop other `node .` / WhatsApp Web linked sessions, then start the bot once.'));
                    return;
                }

                if (isLoggedOut) {
                    require('./lib/sessionId').invalidate();
                    try {
                        rmSync('./session', { recursive: true, force: true });
                        console.log(chalk.yellow('Session folder deleted. Please re-authenticate.'));
                    } catch (error) {
                        console.error('Error deleting session:', error);
                    }
                    console.log(chalk.red('Session logged out. Requesting a fresh pairing code...'));
                    await delay(3000);
                    startXeonBotInc();
                    return;
                }

                if (statusCode === DisconnectReason.restartRequired || statusCode === 515) {
                    log.info('RESTART REQUIRED (pairing done) — restarting now');
                    try {
                        XeonBotInc.ws?.close();
                    } catch {}
                    startXeonBotInc();
                    return;
                }

                if (shouldReconnect) {
                    _retries++;
                    const wait = Math.min(5000 * _retries, 30000);
                    log.info(`RECONNECTING IN ${wait / 1000}s...`);
                    try {
                        XeonBotInc.ws?.close();
                    } catch {}
                    await delay(wait);
                    if (myGen !== _gen) return;
                    startXeonBotInc();
                }
            }
        });

        const antiCallNotified = new Set();

        XeonBotInc.ev.on('group.join-request', (u) => {
            try {
                require('./lib/extras').onJoinRequest(XeonBotInc, u);
            } catch {}
        });

        XeonBotInc.ev.on('call', async (calls) => {
            try {
                const { readState: readAnticallState } = require('./plugins/owner/anticall');
                const state = readAnticallState();
                if (!state.enabled) return;
                for (const call of calls) {
                    const callerJid = call.from || call.peerJid || call.chatId;
                    if (!callerJid) continue;
                    try {
                        try {
                            if (typeof XeonBotInc.rejectCall === 'function' && call.id) {
                                await XeonBotInc.rejectCall(call.id, callerJid);
                            } else if (typeof XeonBotInc.sendCallOfferAck === 'function' && call.id) {
                                await XeonBotInc.sendCallOfferAck(call.id, callerJid, 'reject');
                            }
                        } catch {}

                        if (!antiCallNotified.has(callerJid)) {
                            antiCallNotified.add(callerJid);
                            setTimeout(() => antiCallNotified.delete(callerJid), 60000);
                            await XeonBotInc.sendMessage(callerJid, {
                                text:
                                    (() => {
                                        try {
                                            return JSON.parse(require('fs').readFileSync('./data/anticallmsg.json', 'utf8')).text;
                                        } catch {
                                            return '';
                                        }
                                    })() || '📵 Anticall is enabled. Your call was rejected and you will be blocked.',
                            });
                        }
                    } catch {}
                    setTimeout(async () => {
                        try {
                            await XeonBotInc.updateBlockStatus(callerJid, 'block');
                        } catch {}
                    }, 800);
                }
            } catch (e) {}
        });

        XeonBotInc.ev.on('group-participants.update', async (update) => {
            await handleGroupParticipantUpdate(XeonBotInc, update);
        });

        XeonBotInc.ev.on('status.update', async (status) => {
            await handleStatus(XeonBotInc, status);
        });

        XeonBotInc.ev.on('messages.reaction', async (status) => {
            await handleStatus(XeonBotInc, status);
        });

        return XeonBotInc;
    } catch (error) {
        console.error('Error in startXeonBotInc:', error);
        await delay(5000);
        startXeonBotInc();
    }
}

startXeonBotInc().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err);
});

let file = require.resolve(__filename);
fs.watchFile(file, () => {
    fs.unwatchFile(file);
    console.log(chalk.redBright(`Update ${__filename}`));
    delete require.cache[file];
    require(file);
});
