// Serveur de news pour Booster Club TCG — aucune dépendance (Node 16+)
// Lancer :  NEWS_TOKEN=monMotDePasse node news-server.js
//
//  GET  /news.json            -> le jeu lit les news (public)
//  POST /news                 -> ajoute / modifie une news   (en-tête  Authorization: Bearer <NEWS_TOKEN>)
//        corps JSON : { "title":"…", "text":"…", "tag":"NOUVEAUTÉ", "img":"https://…", "date":"2026-12-02", "id":"facultatif" }
//        (si "id" existe déjà, la news est remplacée)
//  DELETE /news/<id>          -> supprime une news          (même en-tête)
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const TOKEN = process.env.NEWS_TOKEN || '';
const FILE = process.env.NEWS_FILE || path.join(__dirname, 'news-data.json');
if (!TOKEN) { console.error('⚠️  Définis NEWS_TOKEN (mot de passe) avant de lancer.'); process.exit(1); }

let news = [];
try { news = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) {}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(news)); } catch (e) { console.error('sauvegarde impossible', e.message); } };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
const send = (res, code, obj) => { res.writeHead(code, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const authed = req => (req.headers.authorization || '') === 'Bearer ' + TOKEN;

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (req.method === 'GET' && (url === '/news.json' || url === '/news')) return send(res, 200, { news });
  if (req.method === 'GET' && (url === '/admin' || url === '/')) {
    try { const h = fs.readFileSync(path.join(__dirname, 'admin.html')); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(h); }
    catch (e) { return send(res, 200, { ok: true, admin: 'admin.html introuvable' }); }
  }
  if (!authed(req)) return send(res, 401, { error: 'non autorisé' });

  if (req.method === 'POST' && url === '/news') {
    let body = ''; req.on('data', d => { body += d; if (body.length > 3e6) req.destroy(); });
    req.on('end', () => {
      let n; try { n = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'JSON invalide' }); }
      if (!n || (!n.title && !n.text)) return send(res, 400, { error: 'title ou text requis' });
      n.id = String(n.id || Date.now());
      n.date = n.date || new Date().toISOString().slice(0, 10);
      news = news.filter(x => x.id !== n.id); news.unshift(n); news = news.slice(0, 100); save();
      send(res, 200, { ok: true, id: n.id });
    });
    return;
  }
  if (req.method === 'DELETE' && url.startsWith('/news/')) {
    const id = decodeURIComponent(url.slice(6)); news = news.filter(x => x.id !== id); save();
    return send(res, 200, { ok: true });
  }
  send(res, 404, { error: 'introuvable' });
}).listen(PORT, () => console.log('News server sur le port', PORT));
