require('dotenv').config();
const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// DB Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'contract_search',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// 静的配信（/frontend を配る）
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ヘルスチェック
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ===== 登録API =====
// 1) メタ情報の登録
// POST /api/documents (body: {title, doc_type, counterparties, executed_on, status, tags, storage_path})
app.post('/api/documents', async (req, res) => {
 try {
 const { title, doc_type, counterparties = null, executed_on = null, status = 'draft', tags = null, storage_path = null } = req.body || {};

 // 最小バリデーション
 if (!title || !doc_type || !['contract','license'].includes(doc_type)) {
 return res.status(400).json({ error: 'title と doc_type は必須です（doc_type は contract / license）' });
 }
 if (status && !['draft','active','expired','terminated','pending'].includes(status)) {
 return res.status(400).json({ error: 'status が不正です' });
 }

 const sql = `INSERT INTO documents (title, doc_type, counterparties, executed_on, status, tags, storage_path)
 VALUES (?, ?, ?, ?, ?, ?, ?)`;
 const params = [title, doc_type, counterparties, executed_on || null, status, tags, storage_path];
 const [result] = await pool.query(sql, params);
 return res.status(201).json({ id: result.insertId });
 } catch (err) {
 console.error(err);
 return res.status(500).json({ error: 'Internal Server Error' });
 }
});

// 2) 本文テキストの登録/更新
// POST /api/documents/:id/text (body: {content})
app.post('/api/documents/:id/text', async (req, res) => {
 try {
 const id = parseInt(req.params.id, 10);
 const { content = '' } = req.body || {};
 if (!id) return res.status(400).json({ error: 'id が不正です' });

 // 既存なら更新、無ければINSERT
 const [rows] = await pool.query('SELECT doc_id FROM document_texts WHERE doc_id = ? LIMIT 1', [id]);
  if (rows.length) {
 await pool.query('UPDATE document_texts SET content = ? WHERE doc_id = ?', [content, id]);
 } else {
 await pool.query('INSERT INTO document_texts (doc_id, content) VALUES (?, ?)', [id, content]);
 }
 return res.status(200).json({ ok: true });
 } catch (err) {
 console.error(err);
 return res.status(500).json({ error: 'Internal Server Error' });
 }
});

// 検索API
// GET /api/documents?q=...&type=contract|license&status=active&date_from=YYYY-MM-DD&date_to=YYYY-MM-DD&sort=executed_on_desc&page=1&pageSize=20
app.get('/api/documents', async (req, res) => {
  try {
    const {
      q = '',
      type = '',
      status = '',
      date_from = '',
      date_to = '',
      sort = 'executed_on_desc',
      page = '1',
      pageSize = '20',
    } = req.query;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const sizeNum = Math.min(Math.max(parseInt(pageSize, 10) || 20, 1), 100);
    const offset = (pageNum - 1) * sizeNum;

    const where = [];
    const params = [];

    if (type === 'contract' || type === 'license') {
      where.push('d.doc_type = ?');
      params.push(type);
    }
    if (status) {
      where.push('d.status = ?');
      params.push(status);
    }
    if (date_from) {
      where.push('d.executed_on >= ?');
      params.push(date_from);
    }
    if (date_to) {
      where.push('d.executed_on <= ?');
      params.push(date_to);
    }

    let fulltextJoin = '';
    if (q && q.trim().length > 0) {
      fulltextJoin = ' LEFT JOIN document_texts dt ON dt.doc_id = d.id ';
      where.push(`(
        MATCH(d.title) AGAINST(? IN NATURAL LANGUAGE MODE)
        OR MATCH(d.counterparties, d.tags) AGAINST(? IN NATURAL LANGUAGE MODE)
        OR MATCH(dt.content) AGAINST(? IN NATURAL LANGUAGE MODE)
      )`);
      params.push(q, q, q);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    let orderBy = ' ORDER BY d.executed_on DESC, d.id DESC ';
    if (sort === 'executed_on_asc') orderBy = ' ORDER BY d.executed_on ASC, d.id ASC ';
    if (sort === 'title_asc') orderBy = ' ORDER BY d.title ASC ';
    if (sort === 'title_desc') orderBy = ' ORDER BY d.title DESC ';

    // 件数
    const countSql = `
      SELECT COUNT(*) AS cnt
      FROM documents d
      ${fulltextJoin}
      ${whereSql}
    `;
    const [countRows] = await pool.query(countSql, params);
    const total = countRows[0]?.cnt || 0;

    // データ
    const dataSql = `
      SELECT d.id, d.title, d.doc_type, d.counterparties, d.executed_on, d.status, d.tags, d.storage_path
      FROM documents d
      ${fulltextJoin}
      ${whereSql}
      ${orderBy}
      LIMIT ? OFFSET ?
    `;
    const dataParams = params.concat([sizeNum, offset]);
    const [rows] = await pool.query(dataSql, dataParams);

    // 検索ログ（失敗しても無視）
    try {
      const { ip } = req;
      await pool.query(
        'INSERT INTO search_logs (q, status, date_from, date_to, ip) VALUES (?,?,?,?,?)',
        [q || null, status || null, date_from || null, date_to || null, ip || null]
      );
    } catch (_) {}

    res.json({ total, page: pageNum, pageSize: sizeNum, results: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 詳細取得
app.get('/api/documents/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await pool.query(
      'SELECT id, title, doc_type, counterparties, executed_on, status, tags, storage_path FROM documents WHERE id = ? LIMIT 1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not Found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 本文テキスト取得
app.get('/api/documents/:id/text', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await pool.query(
      'SELECT content FROM document_texts WHERE doc_id = ? LIMIT 1',
      [id]
    );
    if (!rows.length) return res.json({ content: '' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 実ファイル配信（簡易）
app.get('/files/:name', (req, res) => {
  const safeName = path.basename(req.params.name);
  const filePath = path.join(__dirname, 'files', safeName);
  res.sendFile(filePath, (err) => {
    if (err) res.status(err.statusCode || 404).end();
  });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});