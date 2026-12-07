const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { JWT_SECRET, authenticate } = require('../middleware/auth');

router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ message: 'Заполните все поля' });
  if (password.length < 6) return res.status(400).json({ message: 'Пароль должен быть не менее 6 символов' });
  db.get('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()], async (err, user) => {
    if (err) return res.status(500).json({ message: 'Ошибка БД' });
    if (user) return res.status(400).json({ message: 'Пользователь с таким email уже существует' });
    try {
      const hash = await bcrypt.hash(password, 10);
      db.run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
        [name.trim(), email.trim().toLowerCase(), hash],
        function (err2) {
          if (err2) return res.status(500).json({ message: 'Ошибка создания пользователя' });
          res.status(201).json({ message: 'Пользователь зарегистрирован' });
        });
    } catch (e) {
      res.status(500).json({ message: 'Ошибка сервера' });
    }
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Заполните все поля' });
  db.get('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()], async (err, user) => {
    if (err) return res.status(500).json({ message: 'Ошибка БД' });
    if (!user) return res.status(401).json({ message: 'Неверный email или пароль' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: 'Неверный email или пароль' });
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email,
              avatar: user.avatar, interests: user.interests, currency: user.currency }
    });
  });
});

router.get('/me', authenticate, (req, res) => {
  db.get('SELECT id, name, email, avatar, interests, wishlist, currency FROM users WHERE id = ?',
    [req.user.id], (err, user) => {
      if (err || !user) return res.status(404).json({ message: 'Пользователь не найден' });
      res.json(user);
    });
});

router.put('/profile', authenticate, (req, res) => {
  const { name, avatar, interests, currency } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ message: 'Имя не может быть пустым' });
  db.run('UPDATE users SET name = ?, avatar = ?, interests = ?, currency = ? WHERE id = ?',
    [name.trim(), avatar || '🎅', interests || '', currency || '₽', req.user.id], (err) => {
      if (err) return res.status(500).json({ message: 'Ошибка сохранения' });
      db.get('SELECT id, name, email, avatar, interests, currency FROM users WHERE id = ?',
        [req.user.id], (err2, user) => {
          if (err2) return res.status(500).json({ message: 'Ошибка' });
          res.json(user);
        });
    });
});

router.post('/change-password', authenticate, (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) return res.status(400).json({ message: 'Заполните все поля' });
  if (newPassword.length < 6) return res.status(400).json({ message: 'Новый пароль — минимум 6 символов' });
  db.get('SELECT password FROM users WHERE id = ?', [req.user.id], async (err, user) => {
    if (err || !user) return res.status(404).json({ message: 'Пользователь не найден' });
    const ok = await bcrypt.compare(oldPassword, user.password);
    if (!ok) return res.status(400).json({ message: 'Неверный текущий пароль' });
    const hash = await bcrypt.hash(newPassword, 10);
    db.run('UPDATE users SET password = ? WHERE id = ?', [hash, req.user.id], (err2) => {
      if (err2) return res.status(500).json({ message: 'Ошибка сохранения' });
      res.json({ message: 'Пароль изменён' });
    });
  });
});

module.exports = router;