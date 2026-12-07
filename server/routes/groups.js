const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../database');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

function generateInviteCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function isMember(groupId, userId, cb) {
  db.get('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
    [groupId, userId], (err, row) => cb(err, !!row));
}

// Создание группы
router.post('/', (req, res) => {
  const { name, budget, currency, exchange_date, exchange_place } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ message: 'Укажите название' });
  const inviteCode = generateInviteCode();
  db.run(
    `INSERT INTO groups (name, budget, currency, invite_code, owner_id, exchange_date, exchange_place)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name.trim(), budget || null, currency || '₽', inviteCode, req.user.id,
     exchange_date || null, exchange_place || null],
    function (err) {
      if (err) return res.status(500).json({ message: 'Ошибка создания группы' });
      const groupId = this.lastID;
      db.run('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
        [groupId, req.user.id], (err2) => {
          if (err2) return res.status(500).json({ message: 'Ошибка добавления' });
          res.status(201).json({ id: groupId, name: name.trim(), invite_code: inviteCode });
        });
    }
  );
});

// Мои группы
router.get('/', (req, res) => {
  const sql = `
    SELECT g.id, g.name, g.budget, g.currency, g.invite_code, g.owner_id,
           g.draw_done, g.exchange_date, g.exchange_place,
           (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS members_count
    FROM groups g
    JOIN group_members gm ON gm.group_id = g.id
    WHERE gm.user_id = ?
    ORDER BY g.created_at DESC`;
  db.all(sql, [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ message: 'Ошибка БД' });
    res.json(rows);
  });
});

// Вступить по коду
router.post('/join', (req, res) => {
  const { invite_code } = req.body || {};
  if (!invite_code) return res.status(400).json({ message: 'Укажите код' });
  db.get('SELECT * FROM groups WHERE invite_code = ?', [invite_code.trim().toUpperCase()], (err, group) => {
    if (err) return res.status(500).json({ message: 'Ошибка БД' });
    if (!group) return res.status(404).json({ message: 'Группа не найдена' });
    if (group.draw_done) return res.status(400).json({ message: 'Жеребьёвка уже проведена' });
    db.get('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group.id, req.user.id], (err2, member) => {
        if (err2) return res.status(500).json({ message: 'Ошибка БД' });
        if (member) return res.status(400).json({ message: 'Вы уже участник' });
        db.run('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
          [group.id, req.user.id], (err3) => {
            if (err3) return res.status(500).json({ message: 'Ошибка присоединения' });
            res.json({ id: group.id, name: group.name, invite_code: group.invite_code });
          });
      });
  });
});

// Детали группы со всей инфой
router.get('/:id', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err) return res.status(500).json({ message: 'Ошибка БД' });
    if (!group) return res.status(404).json({ message: 'Группа не найдена' });
    isMember(groupId, req.user.id, (err2, yes) => {
      if (err2 || !yes) return res.status(403).json({ message: 'Нет доступа' });
      db.all(
        `SELECT u.id, u.name, u.email, u.avatar, u.interests, u.wishlist, u.currency, gm.joined_at
         FROM group_members gm JOIN users u ON u.id = gm.user_id
         WHERE gm.group_id = ? ORDER BY gm.joined_at`,
        [groupId], (err3, members) => {
          if (err3) return res.status(500).json({ message: 'Ошибка БД' });
          const enriched = members.map(m => ({ ...m, items: [], comments: 0, likes: 0, liked: false }));
          if (enriched.length === 0) return send();
          let pending = enriched.length * 3;
          function done() { if (--pending === 0) send(); }
          enriched.forEach(m => {
            db.all('SELECT id, title, url, category FROM wishlist_items WHERE group_id = ? AND user_id = ? ORDER BY created_at',
              [groupId, m.id], (e, items) => { if (!e) m.items = items; done(); });
            db.get('SELECT COUNT(*) c FROM comments WHERE group_id = ? AND target_user_id = ?',
              [groupId, m.id], (e, r) => { if (!e && r) m.comments = r.c; done(); });
            db.get(`SELECT
              (SELECT COUNT(*) FROM likes WHERE group_id = ? AND target_user_id = ?) AS c,
              (SELECT COUNT(*) FROM likes WHERE group_id = ? AND target_user_id = ? AND user_id = ?) AS liked`,
              [groupId, m.id, groupId, m.id, req.user.id], (e, r) => {
                if (!e && r) { m.likes = r.c; m.liked = !!r.liked; }
                done();
              });
          });
          function send() {
            res.json({
              id: group.id, name: group.name, budget: group.budget,
              currency: group.currency, invite_code: group.invite_code,
              owner_id: group.owner_id, draw_done: !!group.draw_done,
              exchange_date: group.exchange_date, exchange_place: group.exchange_place,
              members: enriched, is_owner: group.owner_id === req.user.id
            });
          }
        });
    });
  });
});

// Обновить инфо группы (владелец)
router.put('/:id/info', (req, res) => {
  const groupId = Number(req.params.id);
  const { name, budget, currency, exchange_date, exchange_place } = req.body || {};
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (group.owner_id !== req.user.id) return res.status(403).json({ message: 'Только владелец' });
    db.run('UPDATE groups SET name = ?, budget = ?, currency = ?, exchange_date = ?, exchange_place = ? WHERE id = ?',
      [name || group.name, budget || null, currency || group.currency,
       exchange_date || null, exchange_place || null, groupId], (err2) => {
        if (err2) return res.status(500).json({ message: 'Ошибка сохранения' });
        res.json({ message: 'Информация обновлена' });
      });
  });
});

// Обновить свой текстовый wishlist
router.put('/:id/wishlist', (req, res) => {
  const groupId = Number(req.params.id);
  const { wishlist } = req.body || {};
  isMember(groupId, req.user.id, (err, yes) => {
    if (err || !yes) return res.status(403).json({ message: 'Нет доступа' });
    db.run('UPDATE users SET wishlist = ? WHERE id = ?', [wishlist || '', req.user.id], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка сохранения' });
      res.json({ message: 'Сохранено' });
    });
  });
});

// Wishlist items — добавить
router.post('/:id/wishlist-items', (req, res) => {
  const groupId = Number(req.params.id);
  const { title, url, category } = req.body || {};
  if (!title || !title.trim()) return res.status(400).json({ message: 'Укажите название' });
  isMember(groupId, req.user.id, (err, yes) => {
    if (err || !yes) return res.status(403).json({ message: 'Нет доступа' });
    db.run('INSERT INTO wishlist_items (group_id, user_id, title, url, category) VALUES (?, ?, ?, ?, ?)',
      [groupId, req.user.id, title.trim(), (url || '').trim(), category || 'other'],
      function (err2) {
        if (err2) return res.status(500).json({ message: 'Ошибка сохранения' });
        res.status(201).json({ id: this.lastID, title: title.trim(), url: (url || '').trim(), category: category || 'other' });
      });
  });
});

router.delete('/:id/wishlist-items/:itemId', (req, res) => {
  const itemId = Number(req.params.itemId);
  db.get('SELECT * FROM wishlist_items WHERE id = ?', [itemId], (err, item) => {
    if (err || !item) return res.status(404).json({ message: 'Не найдено' });
    if (item.user_id !== req.user.id) return res.status(403).json({ message: 'Только владелец' });
    db.run('DELETE FROM wishlist_items WHERE id = ?', [itemId], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка' });
      res.json({ message: 'Удалено' });
    });
  });
});

// Комментарии
router.get('/:id/comments/:targetId', (req, res) => {
  const groupId = Number(req.params.id);
  const targetId = Number(req.params.targetId);
  isMember(groupId, req.user.id, (err, yes) => {
    if (err || !yes) return res.status(403).json({ message: 'Нет доступа' });
    db.all(
      `SELECT c.id, c.text, c.created_at, c.author_id, u.name AS author_name, u.avatar AS author_avatar
       FROM comments c JOIN users u ON u.id = c.author_id
       WHERE c.group_id = ? AND c.target_user_id = ? ORDER BY c.created_at ASC`,
      [groupId, targetId], (err2, rows) => {
        if (err2) return res.status(500).json({ message: 'Ошибка БД' });
        res.json(rows);
      });
  });
});

router.post('/:id/comments/:targetId', (req, res) => {
  const groupId = Number(req.params.id);
  const targetId = Number(req.params.targetId);
  const { text } = req.body || {};
  if (!text || !text.trim()) return res.status(400).json({ message: 'Пустой комментарий' });
  isMember(groupId, req.user.id, (err, yes) => {
    if (err || !yes) return res.status(403).json({ message: 'Нет доступа' });
    db.run('INSERT INTO comments (group_id, target_user_id, author_id, text) VALUES (?, ?, ?, ?)',
      [groupId, targetId, req.user.id, text.trim()], (err2) => {
        if (err2) return res.status(500).json({ message: 'Ошибка сохранения' });
        res.status(201).json({ message: 'OK' });
      });
  });
});

router.delete('/:id/comments/:commentId', (req, res) => {
  const commentId = Number(req.params.commentId);
  db.get('SELECT * FROM comments WHERE id = ?', [commentId], (err, c) => {
    if (err || !c) return res.status(404).json({ message: 'Не найдено' });
    if (c.author_id !== req.user.id) return res.status(403).json({ message: 'Только автор' });
    db.run('DELETE FROM comments WHERE id = ?', [commentId], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка' });
      res.json({ message: 'Удалено' });
    });
  });
});

// Лайк toggle
router.post('/:id/likes/:targetId', (req, res) => {
  const groupId = Number(req.params.id);
  const targetId = Number(req.params.targetId);
  isMember(groupId, req.user.id, (err, yes) => {
    if (err || !yes) return res.status(403).json({ message: 'Нет доступа' });
    db.get('SELECT id FROM likes WHERE group_id = ? AND target_user_id = ? AND user_id = ?',
      [groupId, targetId, req.user.id], (err2, like) => {
        if (err2) return res.status(500).json({ message: 'Ошибка БД' });
        if (like) {
          db.run('DELETE FROM likes WHERE id = ?', [like.id], (e) => {
            if (e) return res.status(500).json({ message: 'Ошибка' });
            res.json({ liked: false });
          });
        } else {
          db.run('INSERT INTO likes (group_id, target_user_id, user_id) VALUES (?, ?, ?)',
            [groupId, targetId, req.user.id], (e) => {
              if (e) return res.status(500).json({ message: 'Ошибка' });
              res.json({ liked: true });
            });
        }
      });
  });
});

// Жеребьёвка
router.post('/:id/draw', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (group.owner_id !== req.user.id) return res.status(403).json({ message: 'Только владелец' });
    if (group.draw_done) return res.status(400).json({ message: 'Жеребьёвка уже проведена' });
    db.all('SELECT user_id FROM group_members WHERE group_id = ?', [groupId], (err2, rows) => {
      if (err2) return res.status(500).json({ message: 'Ошибка БД' });
      const members = rows.map(r => r.user_id);
      if (members.length < 2) return res.status(400).json({ message: 'Нужно минимум 2 участника' });
      const shuffled = [...members];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        const stmt = db.prepare('INSERT INTO assignments (group_id, santa_id, receiver_id) VALUES (?, ?, ?)');
        for (let i = 0; i < shuffled.length; i++) {
          stmt.run(groupId, shuffled[i], shuffled[(i + 1) % shuffled.length]);
        }
        stmt.finalize();
        db.run('UPDATE groups SET draw_done = 1 WHERE id = ?', [groupId]);
        db.run('COMMIT', (err3) => {
          if (err3) return res.status(500).json({ message: 'Ошибка при жеребьёвке' });
          res.json({ message: 'Жеребьёвка проведена!' });
        });
      });
    });
  });
});

// Сброс жеребьёвки
router.post('/:id/redraw', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (group.owner_id !== req.user.id) return res.status(403).json({ message: 'Только владелец' });
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      db.run('DELETE FROM assignments WHERE group_id = ?', [groupId]);
      db.run('DELETE FROM checklist WHERE group_id = ?', [groupId]);
      db.run('UPDATE groups SET draw_done = 0 WHERE id = ?', [groupId]);
      db.run('COMMIT', (err2) => {
        if (err2) return res.status(500).json({ message: 'Ошибка' });
        res.json({ message: 'Сброшено' });
      });
    });
  });
});

// Моё назначение
router.get('/:id/my-assignment', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (!group.draw_done) return res.status(400).json({ message: 'Жеребьёвка не проведена' });
    db.get(
      `SELECT u.id, u.name, u.avatar, u.interests, u.wishlist
       FROM assignments a JOIN users u ON u.id = a.receiver_id
       WHERE a.group_id = ? AND a.santa_id = ?`,
      [groupId, req.user.id], (err2, receiver) => {
        if (err2 || !receiver) return res.status(404).json({ message: 'Назначение не найдено' });
        db.all('SELECT id, title, url, category FROM wishlist_items WHERE group_id = ? AND user_id = ? ORDER BY created_at',
          [groupId, receiver.id], (err3, items) => {
            if (err3) return res.status(500).json({ message: 'Ошибка БД' });
            db.get('SELECT bought, packed, sent FROM checklist WHERE group_id = ? AND santa_id = ? AND receiver_id = ?',
              [groupId, req.user.id, receiver.id], (err4, cl) => {
                res.json({
                  receiver: { ...receiver, items: items || [] },
                  checklist: cl || { bought: 0, packed: 0, sent: 0 },
                  group: {
                    id: group.id, name: group.name, budget: group.budget,
                    currency: group.currency, exchange_date: group.exchange_date,
                    exchange_place: group.exchange_place
                  }
                });
              });
          });
      });
  });
});

// Обновить чек-лист
router.put('/:id/checklist', (req, res) => {
  const groupId = Number(req.params.id);
  const { bought, packed, sent } = req.body || {};
  db.get('SELECT receiver_id FROM assignments WHERE group_id = ? AND santa_id = ?',
    [groupId, req.user.id], (err, a) => {
      if (err || !a) return res.status(400).json({ message: 'Нет назначения' });
      db.get('SELECT id FROM checklist WHERE group_id = ? AND santa_id = ? AND receiver_id = ?',
        [groupId, req.user.id, a.receiver_id], (err2, existing) => {
          if (err2) return res.status(500).json({ message: 'Ошибка' });
          if (existing) {
            db.run('UPDATE checklist SET bought = ?, packed = ?, sent = ? WHERE id = ?',
              [bought ? 1 : 0, packed ? 1 : 0, sent ? 1 : 0, existing.id], (e) => {
                if (e) return res.status(500).json({ message: 'Ошибка' });
                res.json({ message: 'OK' });
              });
          } else {
            db.run('INSERT INTO checklist (group_id, santa_id, receiver_id, bought, packed, sent) VALUES (?, ?, ?, ?, ?, ?)',
              [groupId, req.user.id, a.receiver_id, bought ? 1 : 0, packed ? 1 : 0, sent ? 1 : 0], (e) => {
                if (e) return res.status(500).json({ message: 'Ошибка' });
                res.json({ message: 'OK' });
              });
          }
        });
    });
});

// Выйти из группы
router.delete('/:id/leave', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (group.draw_done) return res.status(400).json({ message: 'Нельзя покинуть после жеребьёвки' });
    if (group.owner_id === req.user.id) return res.status(400).json({ message: 'Владелец не может покинуть. Удалите группу.' });
    db.run('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', [groupId, req.user.id], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка' });
      res.json({ message: 'Вы покинули группу' });
    });
  });
});

// Удалить группу
router.delete('/:id', (req, res) => {
  const groupId = Number(req.params.id);
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) return res.status(404).json({ message: 'Не найдена' });
    if (group.owner_id !== req.user.id) return res.status(403).json({ message: 'Только владелец' });
    db.run('DELETE FROM groups WHERE id = ?', [groupId], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка' });
      res.json({ message: 'Удалено' });
    });
  });
});

module.exports = router;