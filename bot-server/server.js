// ASIM DIGITAL HUB — WhatsApp Bot Server
// Pairing code, bot commands (.menu waghera), channel react, polls, REST API
const express = require('express');
const cors = require('cors');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.json());

const sessions = new Map(); // number -> sock

const MENU = `🤖 *ASIM DIGITAL HUB — WhatsApp Bot*
by Asim Safeer

📌 *Commands:*
.menu — ye menu
.ping — bot online hai ya nahi
.alive — bot status
.owner — owner ki maloomat
.price — services ki prices
.order — order karne ke liye
.poll Sawal | Option1 | Option2 — poll banayein
.react <emoji> — message par reaction
.channelreact <channel post link> <emoji> — channel post par reaction

📞 WhatsApp: 0340 8426817
🌐 Portfolio: https://asimdigitalhub.github.io/portfolio/`;

const PRICES = `💰 *Asim Digital Hub — Prices*
💌 Wedding Card: Rs 1,199
🎂 Birthday Invitation: Rs 999
🎉 Birthday Wish: Rs 499
🙏 Thank You Card: Rs 499
📈 TikTok Followers (1000): Rs 799
❤️ TikTok Likes (1000): Rs 199
👀 TikTok Views (1000): Rs 9
Order: WhatsApp 0340 8426817`;

async function startSession(number) {
  if (sessions.has(number)) return sessions.get(number);
  const { state, saveCreds } = await useMultiFileAuthState(`./sessions/${number}`);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '20.0.04']
  });
  sessions.set(number, sock);
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      sessions.delete(number);
      if (code !== DisconnectReason.loggedOut) startSession(number).catch(() => {});
    }
    if (connection === 'open') console.log('Connected:', number);
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;
      const ext = m.message.extendedTextMessage || {}; const text = m.message.conversation || ext.text || ''; const fullText = text + ' ' + (ext.matchedText || '') + ' ' + (ext.canonicalUrl || '');
      const cmd = text.trim().toLowerCase();
      const jid = m.key.remoteJid;
      try {
        if (cmd === '.menu' || cmd === '.help') await sock.sendMessage(jid, { text: MENU });
        else if (cmd === '.ping') await sock.sendMessage(jid, { text: '🏓 Pong! Bot online hai.' });
        else if (cmd === '.alive') await sock.sendMessage(jid, { text: '✅ Asim Digital Hub Bot chal raha hai.' });
        else if (cmd === '.owner') await sock.sendMessage(jid, { text: '👑 Owner: Asim Safeer\nAsim Digital Hub (SMC-Private) Limited\nWhatsApp: 0340 8426817\nEmail: support@asimdigitalhub.com' });
        else if (cmd === '.price') await sock.sendMessage(jid, { text: PRICES });
        else if (cmd === '.promotion' || cmd === '.promo') reply = '📢 WHATSAPP CHANNEL PAID PROMOTION\n\nApne business, brand, product ya service ki tashheer karwayein hamaray WhatsApp Channel par!\n👉 https://whatsapp.com/channel/0029Vb98GARGU3BLRJ1Dky47\n\n💰 PROMOTION PACKAGES\n1️⃣ 1 Day — Rs. 1,000\n2️⃣ 2 Days — Rs. 1,800\n3️⃣ 3 Days — Rs. 2,500\n4️⃣ 7 Days — Rs. 5,000\n5️⃣ 15 Days — Rs. 8,000\n6️⃣ 30 Days — Rs. 15,000\n\n✅ Business / Product / Website & App / YouTube / Social Media Page / Online Store Promotion\n\n📌 Advance payment, content aap dein ge, schedule share kiya jayega.\n\n📲 Booking: https://wa.me/923408426817';
        else if (cmd === '.order') await sock.sendMessage(jid, { text: '🛒 Order ke liye WhatsApp karein: https://wa.me/923408426817' });
        else if (cmd.startsWith('.poll ')) {
          const parts = text.slice(6).split('|').map(s => s.trim()).filter(Boolean);
          if (parts.length >= 3) await sock.sendMessage(jid, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } });
          else await sock.sendMessage(jid, { text: 'Istemaal: .poll Sawal | Option1 | Option2' });
        }
        else if (cmd.startsWith('.channelreact ')) {
          const parts = text.trim().split(/\s+/);
          const link = parts[1] || '';
          const emoji = parts[2] || '❤️';
          const m2 = fullText.match(/channel\/([0-9A-Za-z]+)\/(\d+)/);
          if (!m2) await sock.sendMessage(jid, { text: 'Istemaal: .channelreact <channel post link> <emoji>' });
          else {
            try {
              const meta = await sock.newsletterMetadata('invite', m2[1]);
              const chanJid = meta && meta.id ? meta.id : m2[1] + '@newsletter';
              try { await sock.newsletterFollow(chanJid); } catch (e) {}
              await sock.newsletterReactMessage(chanJid, m2[2], emoji);
              await sock.sendMessage(jid, { text: '✅ Channel post par reaction lag gaya: ' + emoji });
            } catch (e) { await sock.sendMessage(jid, { text: '❌ Reaction nahi laga: ' + e.message }); }
          }
        }
        else if (cmd.startsWith('.channelpost ')) {
          const postText = text.slice(13).trim();
          try {
            const meta = await sock.newsletterMetadata('invite', '0029Vb98GARGU3BLRJ1Dky47');
            const chanJid = meta && meta.id ? meta.id : '0029Vb98GARGU3BLRJ1Dky47@newsletter';
            await sock.sendMessage(chanJid, { text: postText });
            await sock.sendMessage(jid, { text: '✅ Channel par post lag gayi' });
          } catch (e) { await sock.sendMessage(jid, { text: '❌ Post nahi lagi: ' + e.message }); }
        }
        else if (cmd.startsWith('.channelpoll ')) {
          const parts = text.slice(13).split('|').map(x => x.trim()).filter(Boolean);
          try {
            const meta = await sock.newsletterMetadata('invite', '0029Vb98GARGU3BLRJ1Dky47');
            const chanJid = meta && meta.id ? meta.id : '0029Vb98GARGU3BLRJ1Dky47@newsletter';
            await sock.sendMessage(chanJid, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } });
            await sock.sendMessage(jid, { text: '✅ Channel par poll lag gaya' });
          } catch (e) { await sock.sendMessage(jid, { text: '❌ Poll nahi laga: ' + e.message }); }
        }
        else if (cmd.startsWith('.react ')) {
          const emoji = text.slice(7).trim() || '❤️';
          await sock.sendMessage(jid, { react: { text: emoji, key: m.key } });
        }
      } catch (e) { console.error(e.message); }
    }
  });
  return sock;
}

// POST /pair { number: "923408426817" } -> { code: "XXXX-XXXX" }
app.post('/pair', async (req, res) => {
  try {
    let number = String(req.body.number || '').replace(/\D/g, '');
    if (number.startsWith('0')) number = '92' + number.slice(1);
    if (!number || number.length < 10) return res.status(400).json({ error: 'Sahi number likhein, country code ke saath' });
    const old = sessions.get(number);
    if (old && !old.authState.creds.registered) { try { old.end(); } catch(e) {} sessions.delete(number); require('fs').rmSync(`./sessions/${number}`, { recursive: true, force: true }); }
    const sock = await startSession(number);
    if (sock.authState.creds.registered) return res.json({ status: 'already_connected' });
    await new Promise(r => setTimeout(r, 3000));
    const code = await sock.requestPairingCode(number);
    res.json({ code, valid_seconds: 60 });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /send { number, to, text }
app.post('/send', async (req, res) => {
  try {
    const sock = sessions.get(String(req.body.number || '').replace(/\D/g, ''));
    if (!sock) return res.status(404).json({ error: 'Session nahi mila, pehle pair karein' });
    const to = String(req.body.to || '').replace(/\D/g, '') + '@s.whatsapp.net';
    await sock.sendMessage(to, { text: String(req.body.text || '') });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /poll { number, to, question, options: [] }
app.post('/poll', async (req, res) => {
  try {
    const sock = sessions.get(String(req.body.number || '').replace(/\D/g, ''));
    if (!sock) return res.status(404).json({ error: 'Session nahi mila, pehle pair karein' });
    const to = String(req.body.to || '').replace(/\D/g, '') + '@s.whatsapp.net';
    await sock.sendMessage(to, { poll: { name: req.body.question, values: req.body.options || [], selectableCount: 1 } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /channel/react { number, channelJid, messageId, emoji }
app.post('/channel/react', async (req, res) => {
  try {
    const sock = sessions.get(String(req.body.number || '').replace(/\D/g, ''));
    if (!sock) return res.status(404).json({ error: 'Session nahi mila, pehle pair karein' });
    await sock.sendMessage(req.body.channelJid, {
      react: { text: req.body.emoji || '❤️', key: { remoteJid: req.body.channelJid, id: req.body.messageId, fromMe: false } }
    });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/', (req, res) => res.json({ name: 'Asim Digital Hub WhatsApp Bot', status: 'online', sessions: sessions.size }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log('Asim WhatsApp Bot server port', PORT);
  try {
    const fs = require('fs');
    if (fs.existsSync('./sessions')) {
      for (const num of fs.readdirSync('./sessions')) {
        if (/^\d+$/.test(num)) { console.log('Restoring session', num); startSession(num).catch(() => {}); }
      }
    }
  } catch (e) { console.log('restore error', e.message); }
});

// ---- Telegram bot (same commands) ----
async function startTelegram() {
  const fs = require('fs');
  let token = process.env.TELEGRAM_TOKEN || '';
  try { if (!token && fs.existsSync('./telegram-token.txt')) token = fs.readFileSync('./telegram-token.txt', 'utf8').trim(); } catch (e) {}
  if (!token) { console.log('Telegram token nahi, Telegram bot band'); return; }
  const api = 'https://api.telegram.org/bot' + token;
  async function tg(method, body) {
    const r = await fetch(api + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return r.json();
  }
  console.log('Telegram bot shuru');
  const FORCE_CHANNEL = '@AsimDigitalHub';
  async function joinedChannel(userId) {
    try {
      const r = await tg('getChatMember', { chat_id: FORCE_CHANNEL, user_id: userId });
      const st = r && r.result && r.result.status;
      return ['member','administrator','creator'].includes(st);
    } catch (e) { return true; }
  }
  async function askJoin(chatId) {
    await tg('sendMessage', { chat_id: chatId, text: '👋 Khush Aamdeed Asim Digital Hub Bot mein!\n\nBot istemaal karne se pehle hamara channel join karein, phir /start dabayein.', reply_markup: { inline_keyboard: [[{ text: '📢 Channel Join Karein', url: 'https://t.me/AsimDigitalHub' }], [{ text: '✅ Join Kar Liya', callback_data: 'checkjoin' }]] } });
  }
  let offset = 0;
  while (true) {
    try {
      const data = await tg('getUpdates', { offset, timeout: 30 });
      for (const u of (data.result || [])) {
        offset = u.update_id + 1;
        if (u.callback_query) {
          const cq = u.callback_query;
          const cid = cq.message.chat.id;
          const map = { price: PRICES, order: '🛒 Order ke liye WhatsApp karein: https://wa.me/923408426817', owner: '👑 Owner: Asim Safeer\nAsim Digital Hub (SMC-Private) Limited\nWhatsApp: 0340 8426817\nEmail: support@asimdigitalhub.com', ping: '🏓 Pong! Bot online hai.', promotion: '📢 WHATSAPP CHANNEL PAID PROMOTION\n\nApne business, brand, product ya service ki tashheer karwayein hamaray WhatsApp Channel par!\n👉 https://whatsapp.com/channel/0029Vb98GARGU3BLRJ1Dky47\n\n💰 PROMOTION PACKAGES\n1️⃣ 1 Day — Rs. 1,000\n2️⃣ 2 Days — Rs. 1,800\n3️⃣ 3 Days — Rs. 2,500\n4️⃣ 7 Days — Rs. 5,000\n5️⃣ 15 Days — Rs. 8,000\n6️⃣ 30 Days — Rs. 15,000\n\n✅ Business / Product / Website & App / YouTube / Social Media Page / Online Store Promotion\n\n📌 Advance payment, content aap dein ge, schedule share kiya jayega.\n\n📲 Booking: https://wa.me/923408426817', books: '📚 Asim Safeer ki Books — bilkul FREE parhein\n\n1️⃣ Online Business\n👉 https://asimdigitalhub.com/book/\n\n2️⃣ Digital Marketing\n👉 https://asimdigitalhub.com/digital-marketing-book/\n\nDono books Urdu mein hain, English edition bhi maujood hai.\n\n— Asim Safeer, Asim Digital Hub' };
          await tg('answerCallbackQuery', { callback_query_id: cq.id });
          if (cq.data === 'checkjoin') {
            if (await joinedChannel(cq.from.id)) await tg('sendMessage', { chat_id: cid, text: MENU, reply_markup: { inline_keyboard: [[{ text: '💰 Prices', callback_data: 'price' }, { text: '🛒 Order', callback_data: 'order' }], [{ text: '📚 Books', callback_data: 'books' }, { text: '👑 Owner', callback_data: 'owner' }], [{ text: '📢 Promotion', callback_data: 'promotion' }, { text: '🌐 Portfolio', url: 'https://asimdigitalhub.github.io/portfolio/' }], [{ text: '📱 WhatsApp', url: 'https://wa.me/923408426817' }]] } });
            else await askJoin(cid);
            continue;
          }
          if (!(await joinedChannel(cq.from.id))) { await askJoin(cid); continue; }
          if (map[cq.data]) await tg('sendMessage', { chat_id: cid, text: map[cq.data] });
          continue;
        }
        const msg = u.message;
        if (!msg || !msg.text) continue;
        const chatId = msg.chat.id;
        if (msg.chat.type === 'private' && !(await joinedChannel(msg.from.id))) { await askJoin(chatId); continue; }
        const text = msg.text.trim();
        const cmd = text.toLowerCase().replace(/^\//, '.');
        let reply = null;
        if (cmd === '.menu' || cmd === '.help' || cmd === '.start') reply = MENU;
        else if (cmd === '.ping') reply = '🏓 Pong! Bot online hai.';
        else if (cmd === '.alive') reply = '✅ Asim Digital Hub Bot chal raha hai.';
        else if (cmd === '.owner') reply = '👑 Owner: Asim Safeer\nAsim Digital Hub (SMC-Private) Limited\nWhatsApp: 0340 8426817\nEmail: support@asimdigitalhub.com';
        else if (cmd === '.price') reply = PRICES;
        else if (cmd === '.order') reply = '🛒 Order ke liye WhatsApp karein: https://wa.me/923408426817';
        else if (cmd === '.promotion' || cmd === '.promo') reply = '📢 WHATSAPP CHANNEL PAID PROMOTION\n\nApne business, brand, product ya service ki tashheer karwayein hamaray WhatsApp Channel par!\n👉 https://whatsapp.com/channel/0029Vb98GARGU3BLRJ1Dky47\n\n💰 PROMOTION PACKAGES\n1️⃣ 1 Day — Rs. 1,000\n2️⃣ 2 Days — Rs. 1,800\n3️⃣ 3 Days — Rs. 2,500\n4️⃣ 7 Days — Rs. 5,000\n5️⃣ 15 Days — Rs. 8,000\n6️⃣ 30 Days — Rs. 15,000\n\n✅ Business / Product / Website & App / YouTube / Social Media Page / Online Store Promotion\n\n📌 Advance payment, content aap dein ge, schedule share kiya jayega.\n\n📲 Booking: https://wa.me/923408426817';
        else if (cmd === '.book' || cmd === '.books') reply = '📚 Asim Safeer ki Books — bilkul FREE parhein\n\n1️⃣ Online Business\n👉 https://asimdigitalhub.com/book/\n\n2️⃣ Digital Marketing\n👉 https://asimdigitalhub.com/digital-marketing-book/\n\nDono books Urdu mein hain, English edition bhi maujood hai.\n\n— Asim Safeer, Asim Digital Hub';
        else if (cmd.startsWith('.poll ')) {
          const parts = text.slice(6).split('|').map(s => s.trim()).filter(Boolean);
          if (parts.length >= 3) await tg('sendPoll', { chat_id: chatId, question: parts[0], options: parts.slice(1).map(o => ({ text: o })) });
          else reply = 'Istemaal: .poll Sawal | Option1 | Option2';
        }
        else if (cmd.startsWith('.react ')) {
          const emoji = text.slice(7).trim() || '❤️';
          const r = await tg('setMessageReaction', { chat_id: chatId, message_id: msg.message_id, reaction: [{ type: 'emoji', emoji }] });
          if (!r.ok) reply = '❌ Reaction nahi laga: ' + (r.description || '');
        }
        if (reply) {
          const kb = (cmd === '.start' || cmd === '.menu' || cmd === '.help') ? { inline_keyboard: [[{ text: '💰 Prices', callback_data: 'price' }, { text: '🛒 Order', callback_data: 'order' }], [{ text: '📚 Books', callback_data: 'books' }, { text: '👑 Owner', callback_data: 'owner' }], [{ text: '📢 Promotion', callback_data: 'promotion' }, { text: '🌐 Portfolio', url: 'https://asimdigitalhub.github.io/portfolio/' }], [{ text: '📱 WhatsApp', url: 'https://wa.me/923408426817' }]] } : undefined;
          await tg('sendMessage', { chat_id: chatId, text: reply, reply_markup: kb });
        }
      }
    } catch (e) { console.log('telegram error', e.message); await new Promise(r => setTimeout(r, 3000)); }
  }
}
startTelegram();

// ---- Books bot (Digital Marketing / Online Business) ----
async function startBooksBot() {
  const fs = require('fs');
  let token = '';
  try { if (fs.existsSync('./books-token.txt')) token = fs.readFileSync('./books-token.txt', 'utf8').trim(); } catch (e) {}
  if (!token) { console.log('Books bot token nahi, band'); return; }
  const api = 'https://api.telegram.org/bot' + token;
  async function tg(method, body) {
    const r = await fetch(api + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return r.json();
  }
  const WELCOME = '📚 Khush Aamdeed!\n\nMain Asim Safeer ki books ka bot hoon. Dono books bilkul FREE parhein — Urdu mein, English edition bhi maujood hai.\n\nNeeche button dabayein 👇';
  const KB = { inline_keyboard: [[{ text: '📘 Digital Marketing Book', url: 'https://asimdigitalhub.com/digital-marketing-book/' }], [{ text: '📗 Online Business Book', url: 'https://asimdigitalhub.com/book/' }], [{ text: '📢 Channel Join Karein', url: 'https://t.me/AsimDigitalHub' }], [{ text: '👑 Author: Asim Safeer', callback_data: 'author' }]] };
  console.log('Books bot shuru');
  let offset = 0;
  while (true) {
    try {
      const data = await tg('getUpdates', { offset, timeout: 30 });
      for (const u of (data.result || [])) {
        offset = u.update_id + 1;
        if (u.callback_query) {
          const cq = u.callback_query;
          await tg('answerCallbackQuery', { callback_query_id: cq.id });
          await tg('sendMessage', { chat_id: cq.message.chat.id, text: '👑 Asim Safeer — Founder & CEO, Asim Digital Hub\n🌐 https://asimdigitalhub.github.io/portfolio/\n📱 WhatsApp: 0340 8426817' });
          continue;
        }
        const msg = u.message;
        if (!msg || !msg.text) continue;
        await tg('sendMessage', { chat_id: msg.chat.id, text: WELCOME, reply_markup: KB });
      }
    } catch (e) { console.log('books bot error', e.message); await new Promise(r => setTimeout(r, 3000)); }
  }
}
startBooksBot();

// ---- Promotion bot (WhatsApp Channel Paid Promotion) ----
async function startPromoBot() {
  const fs = require('fs');
  let token = '';
  try { if (fs.existsSync('./promo-token.txt')) token = fs.readFileSync('./promo-token.txt', 'utf8').trim(); } catch (e) {}
  if (!token) { console.log('Promo bot token nahi, band'); return; }
  const api = 'https://api.telegram.org/bot' + token;
  async function tg(method, body) {
    const r = await fetch(api + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return r.json();
  }
  const TEXT = '📢 WHATSAPP CHANNEL PAID PROMOTION\n\nApne business, brand, product ya service ki tashheer karwayein hamaray WhatsApp Channel par!\n👉 https://whatsapp.com/channel/0029Vb98GARGU3BLRJ1Dky47\n\n💰 PROMOTION PACKAGES\n1️⃣ 1 Day — Rs. 1,000\n2️⃣ 2 Days — Rs. 1,800\n3️⃣ 3 Days — Rs. 2,500\n4️⃣ 7 Days — Rs. 5,000\n5️⃣ 15 Days — Rs. 8,000\n6️⃣ 30 Days — Rs. 15,000\n\n✅ Business / Product / Website & App / YouTube / Social Media Page / Online Store Promotion\n\n📌 Advance payment, content aap dein ge, schedule share kiya jayega.\n\nBooking ke liye neeche button dabayein 👇';
  const KB = { inline_keyboard: [[{ text: '📲 Booking - WhatsApp', url: 'https://wa.me/923408426817' }], [{ text: '📢 Channel Dekhein', url: 'https://whatsapp.com/channel/0029Vb98GARGU3BLRJ1Dky47' }], [{ text: '👑 Asim Safeer', callback_data: 'owner' }]] };
  console.log('Promo bot shuru');
  let offset = 0;
  while (true) {
    try {
      const data = await tg('getUpdates', { offset, timeout: 30 });
      for (const u of (data.result || [])) {
        offset = u.update_id + 1;
        if (u.callback_query) {
          const cq = u.callback_query;
          await tg('answerCallbackQuery', { callback_query_id: cq.id });
          await tg('sendMessage', { chat_id: cq.message.chat.id, text: '👑 Asim Safeer — Founder & CEO, Asim Digital Hub\n🌐 https://asimdigitalhub.github.io/portfolio/\n📱 WhatsApp: 0340 8426817' });
          continue;
        }
        const msg = u.message;
        if (!msg || !msg.text) continue;
        await tg('sendMessage', { chat_id: msg.chat.id, text: TEXT, reply_markup: KB });
      }
    } catch (e) { console.log('promo bot error', e.message); await new Promise(r => setTimeout(r, 3000)); }
  }
}
startPromoBot();

// ---- Invitation Card bot ----
async function startCardBot() {
  const fs = require('fs');
  let token = '';
  try { if (fs.existsSync('./card-token.txt')) token = fs.readFileSync('./card-token.txt', 'utf8').trim(); } catch (e) {}
  if (!token) { console.log('Card bot token nahi, band'); return; }
  const api = 'https://api.telegram.org/bot' + token;
  async function tg(method, body) {
    const r = await fetch(api + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return r.json();
  }
  const TEXT = '💌 Digital Invitation Cards — Asim Digital Hub\nby Asim Safeer\n\n💰 PRICES\n💍 Premium Wedding Invitation — Rs. 1,199\n🚪 Royal Door Wedding Card — Rs. 1,199\n🎂 Birthday Invitation — Rs. 999\n💐 Engagement / Aqiqah Card — Rs. 999\n🎉 Birthday Wish — Rs. 499\n🙏 Thank You Card — Rs. 499\n📜 Digital Marriage License — Rs. 299\n\n✅ Pehle FREE demo dekhein, phir order karein\n✅ Card ka link WhatsApp par milta hai, guests ko app nahi chahiye\n✅ Apna card khud design karne ke liye Card Panel par login karein\n\nNeeche button dabayein 👇';
  const KB = { inline_keyboard: [[{ text: '🎨 Apna Card Khud Design Karein', url: 'https://asimdigitalhub.com/card-panel/' }], [{ text: '👀 Demo / Cards Dekhein', url: 'https://asimdigitalhub.com/' }], [{ text: '🛒 Order - WhatsApp', url: 'https://wa.me/923408426817' }], [{ text: '⭐ Client Reviews', url: 'https://asimdigitalhub.github.io/client-reviews/' }]] };
  console.log('Card bot shuru');
  let offset = 0;
  while (true) {
    try {
      const data = await tg('getUpdates', { offset, timeout: 30 });
      for (const u of (data.result || [])) {
        offset = u.update_id + 1;
        const msg = u.message;
        if (!msg || !msg.text) continue;
        await tg('sendMessage', { chat_id: msg.chat.id, text: TEXT, reply_markup: KB });
      }
    } catch (e) { console.log('card bot error', e.message); await new Promise(r => setTimeout(r, 3000)); }
  }
}
startCardBot();

// ---- Daily auto channel post (10 AM Pakistan time) ----
const DAILY_POSTS = [
  '💌 Digital Invitation Cards — Wedding card sirf Rs. 1,199! Pehle FREE demo dekhein. Order: https://wa.me/923408426817 — Asim Safeer, Asim Digital Hub',
  '📚 Asim Safeer ki books bilkul FREE parhein: Digital Marketing aur Online Business. https://t.me/DigitalMarketingBookUrduBot',
  '📢 Apne business ki promotion hamaray WhatsApp Channel par karwayein — 1 din sirf Rs. 1,000 se shuru. Booking: https://wa.me/923408426817',
  '🌐 Website, Android App, SEO ya Digital Marketing chahiye? Asim Digital Hub hazir hai. Portfolio: https://asimdigitalhub.github.io/portfolio/',
  '🎂 Birthday Invitation Rs. 999, Birthday Wish Rs. 499 — apna card khud design karein: https://asimdigitalhub.com/card-panel/'
];
async function dailyChannelPost() {
  const fs = require('fs');
  setInterval(async () => {
    try {
      const now = new Date(Date.now() + 5 * 60 * 60 * 1000); // PKT
      const today = now.toISOString().slice(0, 10);
      let last = '';
      try { last = fs.readFileSync('./last-daily-post.txt', 'utf8').trim(); } catch (e) {}
      if (now.getUTCHours() === 10 && last !== today) {
        const sock = sessions.get('923558528276');
        if (!sock) return;
        const meta = await sock.newsletterMetadata('invite', '0029Vb98GARGU3BLRJ1Dky47');
        const chanJid = meta && meta.id ? meta.id : '0029Vb98GARGU3BLRJ1Dky47@newsletter';
        const idx = Math.floor(Date.now() / 86400000) % DAILY_POSTS.length;
        await sock.sendMessage(chanJid, { text: DAILY_POSTS[idx] });
        fs.writeFileSync('./last-daily-post.txt', today);
        console.log('Daily channel post lag gayi', today);
      }
    } catch (e) { console.log('daily post error', e.message); }
  }, 60000);
}
dailyChannelPost();
