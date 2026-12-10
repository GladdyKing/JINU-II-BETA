const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const settings = require('../settings');

const PREFIX = 'JINU-II~';
const DIR = path.join(process.cwd(), 'session');
const CREDS = path.join(DIR, 'creds.json');

let disabled = false;

const envId = () => String(process.env.SESSION_ID || settings.sessionId || '').trim();

function encode() {
    if (!fs.existsSync(CREDS)) return null;
    return PREFIX + zlib.gzipSync(fs.readFileSync(CREDS)).toString('base64');
}

function decode(id) {
    const raw = Buffer.from(String(id).replace(PREFIX, '').trim(), 'base64');
    const json = zlib.gunzipSync(raw).toString('utf8');
    JSON.parse(json);
    return json;
}

function restore() {
    const id = envId();
    if (!id || disabled || fs.existsSync(CREDS)) return false;
    try {
        fs.mkdirSync(DIR, { recursive: true });
        fs.writeFileSync(CREDS, decode(id));
        return true;
    } catch (e) {
        console.log('[session] SESSION_ID is invalid, falling back to pairing code:', e.message);
        return false;
    }
}

function invalidate() {
    disabled = true;
}

module.exports = { encode, restore, invalidate, hasEnvId: () => !!envId() };
