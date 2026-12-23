/* Single place the WhatsApp library is loaded from.
   Prefers the amon-baileys fork (installed as @whiskeysockets/baileys) and falls back to the
   older amonbaileys package, so the bot still boots if the GitHub package did not install
   (no git on the host, GitHub unreachable, npm install skipped).  */
const CANDIDATES = ['@whiskeysockets/baileys', 'amon-baileys', 'amonbaileys'];

let lib = null;
for (const name of CANDIDATES) {
    try {
        lib = require(name);
        global.__baileysSource = name;
        if (name !== CANDIDATES[0]) console.warn(`[baileys] using fallback package "${name}" - run: npm install   (amon-baileys not installed)`);
        break;
    } catch (e) {
        if (e && e.code !== 'MODULE_NOT_FOUND') throw e; // real error inside the package: show it
        if (e && e.message && !e.message.includes(`'${name}'`)) throw e; // a missing dependency OF the package
    }
}
if (!lib) {
    throw new Error(
        'No WhatsApp library installed (tried ' + CANDIDATES.join(', ') + ').\n' +
            'Fix: open the Terminal on your host, go to the bot folder and run:  npm install\n' +
            'amon-baileys is downloaded from GitHub, so the host needs git. If npm install fails on it, run:  npm install amonbaileys'
    );
}
module.exports = lib;
