/* ===== STATE ===== */
const state = {
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  currentGroup: null,
  assignment: null,
};

const CATEGORY_LABELS = {
  book: '📚 Книга', game: '🎮 Игра', clothes: '👕 Одежда',
  gadget: '📱 Гаджет', hobby: '🎨 Хобби', food: '🍫 Еда',
  experience: '🎟️ Впечатление', other: '🎁 Другое'
};

const AVATARS = ['🎅','🤶','🧑‍🎄','🧝','🧚','🦌','⛄','❄️','🎄','🎁','🍪','🥛','🎉','✨','⭐','🌟','☃️','🛷','🐧','🦊','🐻','🎊','🎈','🎀','🧦','🧤','🧣','🍾','🥂','🕯️'];

/* ===== API ===== */
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Ошибка запроса');
  return data;
}

/* ===== UTILS ===== */
function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDateTime(s) {
  if (!s) return '';
  try {
    return new Date(s).toLocaleString('ru-RU', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch { return s; }
}

function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.borderColor = isError ? '#e74c3c' : '';
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 3200);
}

function closeModal() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
  if (document._countdownTimer) {
    clearInterval(document._countdownTimer);
    document._countdownTimer = null;
  }
}

function togglePass(id) {
  const el = document.getElementById(id);
  el.type = el.type === 'password' ? 'text' : 'password';
}

function copyText(text, successMsg = 'Скопировано') {
  navigator.clipboard.writeText(text)
    .then(() => showToast(successMsg))
    .catch(() => showToast('Не удалось скопировать', true));
}

/* ===== VIEWS ===== */
function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
  const topbar = document.getElementById('topbar');
  if (id === 'view-auth') {
    topbar.classList.add('hidden');
  } else {
    topbar.classList.remove('hidden');
    document.getElementById('topbar-name').textContent = state.user ? state.user.name : '';
    document.getElementById('topbar-avatar').textContent = (state.user && state.user.avatar) || '🎅';
  }
}

/* ===== THEME ===== */
function applyTheme() {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.body.dataset.theme = theme;
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  updateSnowColor();
}

function toggleTheme() {
  const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  document.body.dataset.theme = next;
  document.getElementById('theme-toggle').textContent = next === 'dark' ? '☀️' : '🌙';
  updateSnowColor();
}

/* ===== SNOW ===== */
let snowColor = '255,255,255';
let snowFlakes = [];
let snowW = 0, snowH = 0;

function updateSnowColor() {
  snowColor = document.body.dataset.theme === 'light' ? '120,150,210' : '255,255,255';
}

function initSnow() {
  const canvas = document.getElementById('snow-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  function resize() {
    snowW = canvas.width = window.innerWidth;
    snowH = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);
  snowFlakes = Array.from({ length: 70 }, () => ({
    x: Math.random() * snowW,
    y: Math.random() * snowH,
    r: Math.random() * 2.2 + 0.8,
    s: Math.random() * 0.7 + 0.3,
    o: Math.random() * 0.5 + 0.3,
    drift: Math.random() * 0.6 - 0.3
  }));
  function loop() {
    ctx.clearRect(0, 0, snowW, snowH);
    ctx.fillStyle = `rgba(${snowColor},1)`;
    snowFlakes.forEach(f => {
      f.y += f.s;
      f.x += f.drift;
      if (f.y > snowH + 5) { f.y = -5; f.x = Math.random() * snowW; }
      if (f.x > snowW + 5) f.x = -5;
      if (f.x < -5) f.x = snowW + 5;
      ctx.globalAlpha = f.o;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }
  loop();
}

/* ===== CONFETTI ===== */
function fireConfetti() {
  if (typeof confetti !== 'function') return;
  confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 }, colors: ['#d4af37', '#e74c3c', '#2ecc71', '#ffffff'] });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 55, origin: { x: 0, y: 0.7 } }), 200);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 55, origin: { x: 1, y: 0.7 } }), 200);
}

/* ===== AUTH ===== */
function toggleAuth(which) {
  document.getElementById('login-box').classList.toggle('hidden', which !== 'login');
  document.getElementById('register-box').classList.toggle('hidden', which !== 'register');
}

async function register() {
  const name = document.getElementById('register-name').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  try {
    await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
    showToast('Аккаунт создан! Войдите.');
    toggleAuth('login');
    document.getElementById('login-email').value = email;
    document.getElementById('register-name').value = '';
    document.getElementById('register-email').value = '';
    document.getElementById('register-password').value = '';
  } catch (e) { showToast(e.message, true); }
}

async function login() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  try {
    const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    document.getElementById('login-password').value = '';
    const joined = await tryPendingJoin();
    if (joined) await openGroup(joined.id);
    else await showDashboard();
  } catch (e) { showToast(e.message, true); }
}

function logout() {
  state.token = null;
  state.user = null;
  state.currentGroup = null;
  state.assignment = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  showView('view-auth');
  toggleAuth('login');
}

/* ===== INVITE LINK ===== */
function handleInviteLink() {
  const m = window.location.pathname.match(/^\/join\/([A-Z0-9]+)$/i);
  if (m) {
    localStorage.setItem('pending_join', m[1].toUpperCase());
    window.history.replaceState({}, '', '/');
  }
}

async function tryPendingJoin() {
  const code = localStorage.getItem('pending_join');
  if (!code) return null;
  localStorage.removeItem('pending_join');
  try {
    const g = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code: code }) });
    showToast(`Вы вступили в «${g.name}»`);
    return g;
  } catch (e) {
    showToast(e.message, true);
    return null;
  }
}

/* ===== DASHBOARD ===== */
async function showDashboard() {
  showView('view-dashboard');
  await loadGroups();
}

async function loadGroups() {
  const list = document.getElementById('groups-list');
  try {
    const groups = await api('/api/groups');
    if (!groups.length) {
      list.innerHTML = '<div class="empty-state">Пока нет групп. Создайте свою или присоединитесь по коду.</div>';
      return;
    }
    list.innerHTML = groups.map(g => `
      <div class="group-card" onclick="openGroup(${g.id})">
        <h3>${escapeHtml(g.name)}
          ${g.draw_done
            ? '<span class="badge badge-done">🎲 Проведена</span>'
            : '<span class="badge badge-wait">⏳ Ожидание</span>'}
        </h3>
        <div class="meta">
          👥 ${g.members_count} участник(ов)
          ${g.budget ? ` · 💰 ${g.budget} ${escapeHtml(g.currency || '₽')}` : ''}
          ${g.exchange_date ? `<br>📅 ${formatDateTime(g.exchange_date)}` : ''}
        </div>
        ${g.exchange_date && !g.draw_done
          ? `<div class="countdown" id="cd-${g.id}">⏱️ загрузка...</div>`
          : ''}
      </div>
    `).join('');
    groups.forEach(g => {
      if (g.exchange_date && !g.draw_done) {
        startCountdown(g.exchange_date, `cd-${g.id}`);
      }
    });
  } catch (e) { showToast(e.message, true); }
}

/* ===== COUNTDOWN ===== */
function startCountdown(dateStr, targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  function update() {
    const diff = new Date(dateStr).getTime() - Date.now();
    if (diff <= 0) { el.textContent = '🎉 Время пришло!'; return; }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `⏱️ ${d}д ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  update();
  if (!el._timer) el._timer = setInterval(() => {
    if (!document.body.contains(el)) { clearInterval(el._timer); return; }
    update();
  }, 1000);
}

/* ===== CREATE / JOIN GROUP ===== */
function openCreateGroup() {
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>➕ Создать группу</h2>
        <form onsubmit="event.preventDefault(); submitCreateGroup();">
          <input type="text" id="new-group-name" placeholder="Название группы" required maxlength="80">
          <input type="number" id="new-group-budget" placeholder="Бюджет на подарок (необязательно)" min="0" step="1">
          <select id="new-group-currency">
            <option value="₽">₽ Рубли</option><option value="$">$ Доллары</option>
            <option value="€">€ Евро</option><option value="£">£ Фунты</option>
            <option value="₴">₴ Гривны</option><option value="₸">₸ Тенге</option>
            <option value="¥">¥ Юани/Иены</option>
          </select>
          <input type="datetime-local" id="new-group-date" placeholder="Дата обмена">
          <input type="text" id="new-group-place" placeholder="Место обмена (необязательно)" maxlength="120">
          <div class="modal-actions">
            <button type="button" class="btn-outline" onclick="closeModal()">Отмена</button>
            <button type="submit" class="btn-primary">Создать</button>
          </div>
        </form>
      </div>
    </div>
  `);
  setTimeout(() => document.getElementById('new-group-name').focus(), 50);
}

async function submitCreateGroup() {
  const name = document.getElementById('new-group-name').value.trim();
  const budget = document.getElementById('new-group-budget').value;
  const currency = document.getElementById('new-group-currency').value;
  const exchange_date = document.getElementById('new-group-date').value;
  const exchange_place = document.getElementById('new-group-place').value.trim();
  try {
    const g = await api('/api/groups', {
      method: 'POST',
      body: JSON.stringify({ name, budget: budget ? Number(budget) : null, currency, exchange_date: exchange_date || null, exchange_place: exchange_place || null })
    });
    closeModal();
    showToast(`Группа создана! Код: ${g.invite_code}`);
    await loadGroups();
    openGroup(g.id);
  } catch (e) { showToast(e.message, true); }
}

function openJoinGroup() {
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>🔗 Присоединиться</h2>
        <form onsubmit="event.preventDefault(); submitJoinGroup();">
          <input type="text" id="join-code" placeholder="Код приглашения" required
                 style="text-transform:uppercase; letter-spacing:2px; text-align:center; font-size:18px;">
          <div class="modal-actions">
            <button type="button" class="btn-outline" onclick="closeModal()">Отмена</button>
            <button type="submit" class="btn-primary">Присоединиться</button>
          </div>
        </form>
      </div>
    </div>
  `);
  setTimeout(() => document.getElementById('join-code').focus(), 50);
}

async function submitJoinGroup() {
  const invite_code = document.getElementById('join-code').value.trim();
  try {
    const g = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code }) });
    closeModal();
    showToast(`Вы вступили в «${g.name}»`);
    await loadGroups();
    openGroup(g.id);
  } catch (e) { showToast(e.message, true); }
}

/* ===== GROUP VIEW ===== */
async function openGroup(id) {
  showView('view-group');
  const content = document.getElementById('group-content');
  content.innerHTML = '<div class="empty-state">Загрузка...</div>';
  try {
    const g = await api(`/api/groups/${id}`);
    state.currentGroup = g;
    renderGroup(g);
  } catch (e) {
    showToast(e.message, true);
    showDashboard();
  }
}

function renderGroup(g) {
  const content = document.getElementById('group-content');
  const canDraw = g.is_owner && !g.draw_done && g.members.length >= 2;
  const inviteUrl = `${window.location.origin}/join/${g.invite_code}`;

  content.innerHTML = `
    <div class="group-header">
      <h2>${escapeHtml(g.name)}
        ${g.draw_done ? '<span class="badge badge-done">🎲 Жеребьёвка</span>' : '<span class="badge badge-wait">⏳ Ожидание</span>'}
      </h2>
      <div class="info-row">
        ${g.budget ? `<span>💰 <strong>${g.budget} ${escapeHtml(g.currency || '₽')}</strong></span>` : ''}
        <span>👥 <strong>${g.members.length}</strong> участник(ов)</span>
        ${g.exchange_place ? `<span>📍 <strong>${escapeHtml(g.exchange_place)}</strong></span>` : ''}
      </div>
      ${g.exchange_date ? `
        <div class="countdown-box">
          <div class="label">До обмена ${formatDateTime(g.exchange_date)}</div>
          <div class="value" id="group-countdown">—</div>
        </div>
      ` : ''}
      <div class="header-actions">
        <div class="invite-code" onclick="copyText('${g.invite_code}', 'Код скопирован')">
          🔑 ${g.invite_code} 📋
        </div>
        <button class="btn-outline btn-small" onclick="copyText('${inviteUrl}', 'Ссылка-приглашение скопирована')">
          🔗 Пригласить по ссылке
        </button>
        ${g.is_owner ? `<button class="btn-outline btn-small" onclick="editGroupInfo()">✏️ Редактировать</button>` : ''}
        <button class="btn-outline btn-small" onclick="downloadCSV()">📊 CSV</button>
      </div>
    </div>

    <div class="section-title">👥 Участники</div>
    <div class="members-grid">
      ${g.members.map(m => `
        <div class="member-tile" onclick="showMemberPanel(${m.id})">
          <div class="avatar">${escapeHtml(m.avatar || '🎅')}</div>
          <div class="name">${escapeHtml(m.name)}</div>
          <div class="meta">
            ${m.items.length} 🎁 · ${m.likes} ❤️ · ${m.comments} 💬
          </div>
        </div>
      `).join('')}
    </div>

    ${!g.draw_done ? `
      ${g.is_owner ? `
        <div class="draw-box">
          <h3>🎲 Провести жеребьёвку</h3>
          <p>${g.members.length < 2
            ? 'Нужно минимум 2 участника.'
            : 'Когда все собрались, нажмите кнопку. Изменить состав будет нельзя.'}</p>
          <button class="btn-primary" style="width:auto;" ${canDraw ? '' : 'disabled'} onclick="runDraw()">
            🎁 Начать жеребьёвку
          </button>
        </div>
      ` : `
        <div class="draw-box">
          <h3>⏳ Ожидание жеребьёвки</h3>
          <p>Владелец группы ещё не запустил жеребьёвку. Пока что заполните свой список желаний!</p>
        </div>
      `}
    ` : `
      <div class="draw-box">
        <h3>🎉 Жеребьёвка проведена!</h3>
        <p>Узнайте, кому вы дарите подарок.</p>
        <button class="btn-primary" style="width:auto;" onclick="viewAssignment()">🎁 Показать моё назначение</button>
      </div>
      ${g.is_owner ? `
        <div style="margin-top:16px; text-align:center;">
          <button class="btn-outline btn-small" onclick="redraw()">🔄 Перепровести жеребьёвку</button>
        </div>
      ` : ''}
    `}

    <div style="margin-top:24px; text-align:center;">
      ${g.is_owner
        ? '<button class="btn-danger btn-small" onclick="deleteGroup()">🗑️ Удалить группу</button>'
        : '<button class="btn-danger btn-small" onclick="leaveGroup()">🚪 Покинуть группу</button>'}
    </div>
  `;

  if (g.exchange_date) startCountdown(g.exchange_date, 'group-countdown');
}

/* ===== MEMBER PANEL ===== */
async function showMemberPanel(userId) {
  const g = state.currentGroup;
  const member = g.members.find(m => m.id === userId);
  if (!member) return;
  const isMe = userId === state.user.id;
  let comments = [];
  try { comments = await api(`/api/groups/${g.id}/comments/${userId}`); } catch {}

  const itemsHtml = member.items.length
    ? member.items.map(it => `
        <div class="wishlist-item">
          <div class="cat">${CATEGORY_LABELS[it.category]?.split(' ')[0] || '🎁'}</div>
          <div class="title">
            ${it.url
              ? `<a href="${escapeHtml(it.url)}" target="_blank" rel="noopener">${escapeHtml(it.title)} ↗</a>`
              : escapeHtml(it.title)}
          </div>
          ${isMe ? `<button class="btn-close-small" onclick="deleteWishlistItem(${it.id}, ${userId})">✕</button>` : ''}
        </div>
      `).join('')
    : '<div class="text-muted">Пока пусто</div>';

  const commentsHtml = comments.length
    ? comments.map(c => `
        <div class="comment">
          <div class="comment-avatar">${escapeHtml(c.author_avatar || '🎅')}</div>
          <div class="comment-body">
            <div class="comment-author">${escapeHtml(c.author_name)}</div>
            <div>${escapeHtml(c.text)}</div>
          </div>
          ${c.author_id === state.user.id
            ? `<button class="btn-close-small" onclick="deleteComment(${c.id}, ${userId})">✕</button>`
            : ''}
        </div>
      `).join('')
    : '<div class="text-muted">Пока нет комментариев</div>';

  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
      <div class="modal modal-wide">
        <div class="modal-header">
          <div class="avatar-large">${escapeHtml(member.avatar || '🎅')}</div>
          <div style="flex:1;">
            <h2>${escapeHtml(member.name)}${isMe ? '<span class="badge-me">это вы</span>' : ''}</h2>
            <div class="text-muted">${escapeHtml(member.interests || 'Интересы не указаны')}</div>
          </div>
          <button class="btn-close" onclick="closeModal()">✕</button>
        </div>

        <div class="section">
          <div class="like-row">
            ${isMe
              ? `<span class="text-muted">❤️ ${member.likes} лайков от группы</span>`
              : `<button class="btn-like ${member.liked ? 'liked' : ''}" id="like-btn" onclick="toggleLike(${userId})">
                   ${member.liked ? '❤️' : '🤍'} <span id="like-count">${member.likes}</span>
                 </button>`}
          </div>
        </div>

        <div class="section">
          <h3>🎁 Пожелания</h3>
          ${isMe
            ? `<textarea id="wishlist-text" placeholder="Коротко о том, что вам нравится...">${escapeHtml(member.wishlist || '')}</textarea>
               <button class="btn-outline btn-small" onclick="saveWishlist()">💾 Сохранить</button>`
            : `<div class="wishlist-text">${escapeHtml(member.wishlist || 'Не заполнено')}</div>`}
        </div>

        <div class="section">
          <h3>📝 Список подарков</h3>
          <div id="wishlist-items-list">${itemsHtml}</div>
          ${isMe ? `
            <div class="add-item-form">
              <select id="new-item-category">
                ${Object.entries(CATEGORY_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
              </select>
              <input type="text" id="new-item-title" placeholder="Название подарка" maxlength="200">
              <input type="url" id="new-item-url" placeholder="Ссылка (необязательно)" maxlength="500">
              <button class="btn-primary btn-small" onclick="addWishlistItem(${userId})">+ Добавить</button>
            </div>
          ` : ''}
        </div>

        <div class="section">
          <h3>💬 Комментарии (${comments.length})</h3>
          <div id="comments-list">${commentsHtml}</div>
          <div class="add-comment">
            <input type="text" id="new-comment" placeholder="Написать комментарий..." maxlength="500"
                   onkeypress="if(event.key==='Enter')addComment(${userId})">
            <button class="btn-primary btn-small" onclick="addComment(${userId})">Отправить</button>
          </div>
        </div>
      </div>
    </div>
  `);
}

async function saveWishlist() {
  const wishlist = document.getElementById('wishlist-text').value;
  try {
    await api(`/api/groups/${state.currentGroup.id}/wishlist`, { method: 'PUT', body: JSON.stringify({ wishlist }) });
    showToast('Сохранено');
    await openGroup(state.currentGroup.id);
    closeModal();
  } catch (e) { showToast(e.message, true); }
}

async function addWishlistItem(userId) {
  const category = document.getElementById('new-item-category').value;
  const title = document.getElementById('new-item-title').value.trim();
  const url = document.getElementById('new-item-url').value.trim();
  if (!title) return showToast('Укажите название', true);
  try {
    await api(`/api/groups/${state.currentGroup.id}/wishlist-items`, {
      method: 'POST',
      body: JSON.stringify({ title, url, category })
    });
    showToast('Добавлено');
    closeModal();
    await openGroup(state.currentGroup.id);
    await showMemberPanel(userId);
  } catch (e) { showToast(e.message, true); }
}

async function deleteWishlistItem(itemId, userId) {
  if (!confirm('Удалить?')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/wishlist-items/${itemId}`, { method: 'DELETE' });
    closeModal();
    await openGroup(state.currentGroup.id);
    await showMemberPanel(userId);
  } catch (e) { showToast(e.message, true); }
}

async function toggleLike(targetId) {
  try {
    const res = await api(`/api/groups/${state.currentGroup.id}/likes/${targetId}`, { method: 'POST' });
    const member = state.currentGroup.members.find(m => m.id === targetId);
    if (member) {
      member.liked = res.liked;
      member.likes += res.liked ? 1 : -1;
    }
    const btn = document.getElementById('like-btn');
    const cnt = document.getElementById('like-count');
    if (btn && cnt) {
      btn.classList.toggle('liked', res.liked);
      btn.innerHTML = `${res.liked ? '❤️' : '🤍'} <span id="like-count">${member.likes}</span>`;
    }
  } catch (e) { showToast(e.message, true); }
}

async function addComment(targetId) {
  const text = document.getElementById('new-comment').value.trim();
  if (!text) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/comments/${targetId}`, {
      method: 'POST', body: JSON.stringify({ text })
    });
    closeModal();
    await showMemberPanel(targetId);
  } catch (e) { showToast(e.message, true); }
}

async function deleteComment(commentId, targetId) {
  if (!confirm('Удалить комментарий?')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/comments/${commentId}`, { method: 'DELETE' });
    closeModal();
    await showMemberPanel(targetId);
  } catch (e) { showToast(e.message, true); }
}

/* ===== DRAW ===== */
async function runDraw() {
  if (!confirm('Провести жеребьёвку? После этого изменить состав будет нельзя.')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/draw`, { method: 'POST' });
    fireConfetti();
    showToast('🎉 Жеребьёвка проведена!');
    await openGroup(state.currentGroup.id);
  } catch (e) { showToast(e.message, true); }
}

async function redraw() {
  if (!confirm('Сбросить и провести жеребьёвку заново? Все назначения и чек-листы будут удалены.')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/redraw`, { method: 'POST' });
    showToast('Сброшено');
    await openGroup(state.currentGroup.id);
  } catch (e) { showToast(e.message, true); }
}

async function deleteGroup() {
  if (!confirm('Удалить группу навсегда?')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}`, { method: 'DELETE' });
    showToast('Удалено');
    showDashboard();
  } catch (e) { showToast(e.message, true); }
}

async function leaveGroup() {
  if (!confirm('Покинуть группу?')) return;
  try {
    await api(`/api/groups/${state.currentGroup.id}/leave`, { method: 'DELETE' });
    showToast('Вы покинули группу');
    showDashboard();
  } catch (e) { showToast(e.message, true); }
}

function editGroupInfo() {
  const g = state.currentGroup;
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>✏️ Редактировать</h2>
        <form onsubmit="event.preventDefault(); submitEditGroup();">
          <input type="text" id="edit-name" value="${escapeHtml(g.name)}" placeholder="Название" required>
          <input type="number" id="edit-budget" value="${g.budget || ''}" placeholder="Бюджет" min="0" step="1">
          <select id="edit-currency">
            ${['₽','$','€','£','₴','₸','¥'].map(c =>
              `<option value="${c}" ${g.currency===c?'selected':''}>${c}</option>`).join('')}
          </select>
          <input type="datetime-local" id="edit-date" value="${g.exchange_date || ''}">
          <input type="text" id="edit-place" value="${escapeHtml(g.exchange_place || '')}" placeholder="Место">
          <div class="modal-actions">
            <button type="button" class="btn-outline" onclick="closeModal()">Отмена</button>
            <button type="submit" class="btn-primary">Сохранить</button>
          </div>
        </form>
      </div>
    </div>
  `);
}

async function submitEditGroup() {
  const name = document.getElementById('edit-name').value.trim();
  const budget = document.getElementById('edit-budget').value;
  const currency = document.getElementById('edit-currency').value;
  const exchange_date = document.getElementById('edit-date').value;
  const exchange_place = document.getElementById('edit-place').value.trim();
  try {
    await api(`/api/groups/${state.currentGroup.id}/info`, {
      method: 'PUT',
      body: JSON.stringify({ name, budget: budget ? Number(budget) : null, currency, exchange_date: exchange_date || null, exchange_place: exchange_place || null })
    });
    showToast('Сохранено');
    closeModal();
    openGroup(state.currentGroup.id);
  } catch (e) { showToast(e.message, true); }
}

/* ===== ASSIGNMENT ===== */
async function viewAssignment() {
  showView('view-assignment');
  const content = document.getElementById('assignment-content');
  content.innerHTML = '<div class="empty-state">Загрузка...</div>';
  try {
    const data = await api(`/api/groups/${state.currentGroup.id}/my-assignment`);
    state.assignment = data;
    const r = data.receiver;
    const itemsHtml = r.items.length
      ? r.items.map(it => `
          <div class="wishlist-item">
            <div class="cat">${CATEGORY_LABELS[it.category]?.split(' ')[0] || '🎁'}</div>
            <div class="title">
              ${it.url
                ? `<a href="${escapeHtml(it.url)}" target="_blank" rel="noopener">${escapeHtml(it.title)} ↗</a>`
                : escapeHtml(it.title)}
            </div>
          </div>
        `).join('')
      : '<div class="text-muted">Список подарков пуст</div>';

    content.innerHTML = `
      <div id="assignment-card" class="assignment-card">
        <div class="label">🎁 Вы дарите подарок</div>
        <div class="receiver-avatar">${escapeHtml(r.avatar || '🎅')}</div>
        <div class="receiver-name">${escapeHtml(r.name)}</div>
        ${r.interests ? `<div class="receiver-interests">💭 ${escapeHtml(r.interests)}</div>` : ''}
        ${r.wishlist ? `<div class="wishlist"><div class="title">🎁 Пожелания:</div><div class="wishlist-text-block">${escapeHtml(r.wishlist)}</div></div>` : ''}
        <div class="wishlist">
          <div class="title">📝 Список подарков:</div>
          ${itemsHtml}
        </div>
        ${data.group.budget ? `<div style="margin-top:14px;color:var(--text-muted);">💰 Бюджет: <strong>${data.group.budget} ${escapeHtml(data.group.currency || '₽')}</strong></div>` : ''}
        ${data.group.exchange_date ? `<div style="color:var(--text-muted);">📅 ${formatDateTime(data.group.exchange_date)}</div>` : ''}
        ${data.group.exchange_place ? `<div style="color:var(--text-muted);">📍 ${escapeHtml(data.group.exchange_place)}</div>` : ''}
        <div class="checklist">
          <h3 style="margin-bottom:6px;">✅ Мой чек-лист</h3>
          <label><input type="checkbox" id="chk-bought" ${data.checklist.bought ? 'checked' : ''} onchange="updateChecklist()"> 🛒 Куплено</label>
          <label><input type="checkbox" id="chk-packed" ${data.checklist.packed ? 'checked' : ''} onchange="updateChecklist()"> 🎀 Упаковано</label>
          <label><input type="checkbox" id="chk-sent" ${data.checklist.sent ? 'checked' : ''} onchange="updateChecklist()"> 📤 Отправлено</label>
        </div>
      </div>
      <div class="assignment-actions">
        <button class="btn-outline" onclick="shareCard()">📸 Поделиться картинкой</button>
        <button class="btn-outline" onclick="exportPDF()">📄 Скачать PDF</button>
      </div>
    `;
  } catch (e) {
    content.innerHTML = `<div class="empty-state">${escapeHtml(e.message)}</div>`;
  }
}

async function updateChecklist() {
  try {
    await api(`/api/groups/${state.currentGroup.id}/checklist`, {
      method: 'PUT',
      body: JSON.stringify({
        bought: document.getElementById('chk-bought').checked,
        packed: document.getElementById('chk-packed').checked,
        sent: document.getElementById('chk-sent').checked
      })
    });
    showToast('Сохранено');
  } catch (e) { showToast(e.message, true); }
}

function backToGroup() {
  if (state.currentGroup) openGroup(state.currentGroup.id);
}

/* ===== SHARE CARD ===== */
function shareCard() {
  if (!state.assignment) return;
  const data = state.assignment;
  const canvas = document.createElement('canvas');
  canvas.width = 800; canvas.height = 800;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 800, 800);
  grad.addColorStop(0, '#1a3a5c');
  grad.addColorStop(1, '#0b1a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 800);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 752, 752);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 44px "Segoe UI", sans-serif';
  ctx.fillText('🎅 Секретный Санта 🎁', 400, 120);

  ctx.fillStyle = '#8ba3bd';
  ctx.font = '30px "Segoe UI", sans-serif';
  ctx.fillText('Я — Санта для', 400, 280);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px "Segoe UI", sans-serif';
  ctx.fillText(data.receiver.name.slice(0, 20), 400, 400);

  ctx.font = '100px "Segoe UI", sans-serif';
  ctx.fillText(data.receiver.avatar || '🎅', 400, 540);

  ctx.fillStyle = '#8ba3bd';
  ctx.font = '26px "Segoe UI", sans-serif';
  ctx.fillText(`Группа: ${state.currentGroup.name}`, 400, 640);

  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 32px "Segoe UI", sans-serif';
  ctx.fillText('🎄 С Новым Годом! 🎄', 400, 720);

  const link = document.createElement('a');
  link.download = `santa-${data.receiver.name}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Картинка скачана');
}

/* ===== PDF ===== */
function exportPDF() {
  const el = document.getElementById('assignment-card');
  if (!el || typeof html2pdf === 'undefined') {
    showToast('PDF недоступен', true);
    return;
  }
  const bg = getComputedStyle(document.body).getPropertyValue('--card').trim() || '#1a2f4a';
  html2pdf().set({
    margin: 8,
    filename: `santa-${state.assignment.receiver.name}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, backgroundColor: bg, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(el).save();
  showToast('PDF скачивается...');
}

/* ===== CSV ===== */
function downloadCSV() {
  const g = state.currentGroup;
  if (!g) return;
  const rows = [['Имя', 'Email', 'Аватар', 'Интересы', 'Пожелания', 'Подарков в списке']];
  g.members.forEach(m => {
    rows.push([m.name, m.email, m.avatar || '', m.interests || '', m.wishlist || '', m.items.length]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `group-${g.name}.csv`;
  link.click();
  showToast('CSV скачан');
}

/* ===== PROFILE ===== */
function openProfile() {
  const u = state.user;
  const selectedAvatar = u.avatar || '🎅';
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>👤 Мой профиль</h2>
        <div class="section">
          <h3>Выберите аватар</h3>
          <div class="avatar-grid" id="avatar-grid">
            ${AVATARS.map(a => `
              <div class="avatar-option ${a === selectedAvatar ? 'selected' : ''}" data-emoji="${a}"
                   onclick="pickAvatar(this)">${a}</div>
            `).join('')}
          </div>
        </div>
        <div class="section">
          <h3>Имя и интересы</h3>
          <input type="text" id="profile-name" value="${escapeHtml(u.name)}" placeholder="Имя">
          <textarea id="profile-interests" placeholder="Опишите ваши интересы — это поможет Санте подобрать подарок">${escapeHtml(u.interests || '')}</textarea>
          <select id="profile-currency">
            ${['₽','$','€','£','₴','₸','¥'].map(c =>
              `<option value="${c}" ${u.currency === c ? 'selected' : ''}>${c} — валюта по умолчанию</option>`).join('')}
          </select>
          <button class="btn-primary btn-small" onclick="saveProfile()">💾 Сохранить профиль</button>
        </div>
        <div class="section">
          <h3>🔐 Смена пароля</h3>
          <input type="password" id="old-password" placeholder="Текущий пароль">
          <input type="password" id="new-password" placeholder="Новый пароль (мин. 6 символов)">
          <button class="btn-outline btn-small" onclick="changePassword()">Сменить пароль</button>
        </div>
        <div class="modal-actions" style="margin-top:16px;">
          <button class="btn-outline" onclick="closeModal()">Закрыть</button>
        </div>
      </div>
    </div>
  `);
}

function pickAvatar(el) {
  document.querySelectorAll('#avatar-grid .avatar-option').forEach(a => a.classList.remove('selected'));
  el.classList.add('selected');
}

async function saveProfile() {
  const name = document.getElementById('profile-name').value.trim();
  const selectedAvatarEl = document.querySelector('#avatar-grid .avatar-option.selected');
  const avatar = selectedAvatarEl ? selectedAvatarEl.dataset.emoji : '🎅';
  const interests = document.getElementById('profile-interests').value.trim();
  const currency = document.getElementById('profile-currency').value;
  try {
    const updated = await api('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, avatar, interests, currency })
    });
    state.user = updated;
    localStorage.setItem('user', JSON.stringify(updated));
    document.getElementById('topbar-avatar').textContent = avatar;
    document.getElementById('topbar-name').textContent = name;
    showToast('Профиль сохранён');
    closeModal();
  } catch (e) { showToast(e.message, true); }
}

async function changePassword() {
  const oldPassword = document.getElementById('old-password').value;
  const newPassword = document.getElementById('new-password').value;
  if (!oldPassword || !newPassword) return showToast('Заполните оба поля', true);
  try {
    await api('/api/auth/change-password', {
      method: 'POST', body: JSON.stringify({ oldPassword, newPassword })
    });
    showToast('Пароль изменён');
    document.getElementById('old-password').value = '';
    document.getElementById('new-password').value = '';
  } catch (e) { showToast(e.message, true); }
}

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme();
  initSnow();
  handleInviteLink();

  if (state.token && state.user) {
    try {
      const me = await api('/api/auth/me');
      state.user = me;
      localStorage.setItem('user', JSON.stringify(me));
      const joined = await tryPendingJoin();
      if (joined) await openGroup(joined.id);
      else await showDashboard();
    } catch (e) {
      logout();
    }
  } else {
    showView('view-auth');
  }
});