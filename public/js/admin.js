// ═══════════════════════════════════════
//  ADMIN DASHBOARD — JavaScript
// ═══════════════════════════════════════

(function () {
  if (localStorage.getItem('theme') === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  // ── State ──
  let currentUser = null;
  let departments = [];
  let selectedDepartment = null;
  let currentCategory = 'kunlik';
  let selectedDate = '';
  let searchQuery = '';
  let notifInterval = null;
  let currentFileId = null;

  // ── DOM Elements ──
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.getElementById('mainContent');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const departmentList = document.getElementById('departmentList');
  const fileGrid = document.getElementById('fileGrid');
  const emptyState = document.getElementById('emptyState');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const pageTitle = document.getElementById('pageTitle');
  const sectionTitle = document.getElementById('sectionTitle');
  const dateFilter = document.getElementById('dateFilter');
  const clearDateBtn = document.getElementById('clearDate');
  const searchInput = document.getElementById('searchInput');
  const notifBtn = document.getElementById('notifBtn');
  const notifBadge = document.getElementById('notifBadge');
  const notifDropdown = document.getElementById('notifDropdown');
  const notifList = document.getElementById('notifList');
  const markAllRead = document.getElementById('markAllRead');
  const themeToggle = document.getElementById('themeToggle');
  const logoutBtn = document.getElementById('logoutBtn');
  const previewModal = document.getElementById('previewModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');
  const modalDownload = document.getElementById('modalDownload');
  const commentsList = document.getElementById('commentsList');
  const commentInput = document.getElementById('commentInput');
  const commentSend = document.getElementById('commentSend');

  // ═══ INIT ═══
  async function init() {
    try {
      const res = await fetch('/api/me');
      if (!res.ok) { window.location.href = '/'; return; }
      const data = await res.json();
      currentUser = data.user;
      if (currentUser.role !== 'admin') { window.location.href = '/dashboard'; return; }
    } catch { window.location.href = '/'; return; }

    await loadDepartments();
    loadFiles();
    loadNotifications();
    setupEvents();

    notifInterval = setInterval(loadNotifications, 15000);

    handleResize();
    window.addEventListener('resize', handleResize);

    const themeToggle = document.getElementById('themeToggle');
    if (localStorage.getItem('theme') === 'dark') {
      themeToggle.textContent = '☀️';
    }
  }

  // ═══ DEPARTMENTS ═══
  async function loadDepartments() {
    try {
      const res = await fetch('/api/departments');
      departments = await res.json();
      renderDepartments();
    } catch (err) {
      console.error('Departments load error:', err);
    }
  }

  function renderDepartments() {
    let html = `
      <a class="nav-item ${!selectedDepartment ? 'active' : ''}" data-dept="all">
        <span class="icon">🏢</span>
        <span class="sidebar-text">Barcha bo'limlar</span>
      </a>
    `;

    departments.forEach(dept => {
      html += `
        <a class="nav-item ${selectedDepartment === dept.id ? 'active' : ''}" data-dept="${dept.id}">
          <span class="icon">${dept.icon}</span>
          <span class="sidebar-text">${dept.name}</span>
        </a>
      `;
    });

    departmentList.innerHTML = html;

    departmentList.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const dept = item.dataset.dept;
        selectedDepartment = dept === 'all' ? null : parseInt(dept);

        departmentList.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        const deptData = departments.find(d => d.id === selectedDepartment);
        pageTitle.textContent = deptData ? `${deptData.icon} ${deptData.name}` : 'Barcha bo\'limlar';

        if (selectedDepartment) {
          fetch('/api/notifications/mark-read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ department: selectedDepartment })
          }).then(() => loadNotifications());
        }

        loadFiles();
        closeMobileSidebar();
      });
    });
  }

  // ═══ FILES ═══
  async function loadFiles() {
    fileGrid.innerHTML = '';
    emptyState.style.display = 'none';
    loadingSpinner.style.display = 'block';

    const params = new URLSearchParams();
    if (selectedDepartment) params.set('department', selectedDepartment);
    if (selectedDate) params.set('date', selectedDate);
    params.set('category', currentCategory);
    if (searchQuery) params.set('search', searchQuery);

    try {
      const res = await fetch(`/api/files?${params}`);
      const files = await res.json();
      loadingSpinner.style.display = 'none';

      if (files.length === 0) {
        emptyState.style.display = 'block';
        return;
      }

      renderFileGrid(files);
    } catch (err) {
      loadingSpinner.style.display = 'none';
      emptyState.style.display = 'block';
      console.error('Files load error:', err);
    }
  }

  function renderFileGrid(files) {
    updateStatistics(files);
    
    // Sort logic
    const sortVal = document.getElementById('sortFilter')?.value || 'newest';
    if (sortVal === 'newest') files.sort((a,b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    if (sortVal === 'oldest') files.sort((a,b) => new Date(a.uploadedAt) - new Date(b.uploadedAt));
    if (sortVal === 'size') files.sort((a,b) => b.size - a.size);

    const today = new Date();
    today.setHours(0,0,0,0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const groups = {};

    files.forEach(f => {
      const d = new Date(f.uploadedAt);
      d.setHours(0,0,0,0);
      
      let groupKey;
      if (d.getTime() === today.getTime()) {
        groupKey = 'Bugun';
      } else if (d.getTime() === yesterday.getTime()) {
        groupKey = 'Kecha';
      } else {
        groupKey = d.toLocaleDateString('uz-UZ').replace(/\//g, '.'); // Format to DD.MM.YYYY
      }

      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(f);
    });

    let html = '';
    
    // Sort group keys so that Bugun is first, Kecha is second, and then by Date descending
    const keys = Object.keys(groups);
    const sortedKeys = keys.sort((a, b) => {
      if (a === 'Bugun') return -1;
      if (b === 'Bugun') return 1;
      if (a === 'Kecha') return -1;
      if (b === 'Kecha') return 1;
      
      const parseDate = (str) => {
        const parts = str.split('.');
        if (parts.length === 3) return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        return new Date(0);
      };
      return parseDate(b) - parseDate(a);
    });

    sortedKeys.forEach(title => {
      const items = groups[title];
      if (!items.length) return;
      html += `<div class="date-group-header">${title}</div>`;
      html += items.map(file => {
        const ext = file.extension.replace('.', '');
        const badgeClass = ext === 'pdf' ? 'badge-pdf' : (ext.startsWith('doc') ? 'badge-doc' : 'badge-xls');
        const typeIcon = ext === 'pdf' ? '📕' : (ext.startsWith('doc') ? '📘' : '📗');
        const unseenClass = !file.seen ? 'unseen' : '';
        const date = new Date(file.uploadedAt).toLocaleDateString('uz-UZ');
        const size = formatSize(file.size);
        const commentCount = (file.comments && file.comments.length) || 0;
        const commentBadge = commentCount > 0 ? `<span style="font-size:11px;color:var(--text-secondary);">💬 ${commentCount}</span>` : '';
        const userComment = file.comment ? `<div style="font-size:11px;color:var(--accent);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📝 ${file.comment}</div>` : '';
        const hue = (file.department * 24) % 360;
        const borderStyle = `border-top: 4px solid hsl(${hue}, 70%, 55%);`;

        return `
          <div class="file-card ${unseenClass}" style="${borderStyle}" data-id="${file.id}" data-path="${file.path}" data-name="${file.originalName}" data-ext="${ext}">
            <button class="card-cmt-btn" data-id="${file.id}" onclick="event.stopPropagation()">+ Izoh</button>
            <div class="file-preview">
              <div class="file-type-icon">${typeIcon}</div>
              <span class="file-type-badge ${badgeClass}">${ext.toUpperCase()}</span>
            </div>
            <div class="file-info">
              <div class="file-name" title="${file.originalName}">${file.originalName}</div>
              ${userComment}
              <div class="file-meta">
                <span class="dept-badge">${file.departmentName}</span>
                <span>${commentBadge} ${size}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');
    });

    if (!html) {
      html = `<div style="grid-column: 1/-1; padding: 40px; text-align: center; color: var(--text-secondary);">Tanlangan vaqt oralig'ida fayllar topilmadi.</div>`;
    }
    fileGrid.innerHTML = html;

    fileGrid.querySelectorAll('.file-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        openPreview(card.dataset.path, card.dataset.name, card.dataset.ext, id);

        fetch('/api/notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileIds: [id] })
        }).then(() => {
          card.classList.remove('unseen');
          loadNotifications();
        });
      });
    });

    fileGrid.querySelectorAll('.card-cmt-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const card = btn.closest('.file-card');
        openPreview(card.dataset.path, card.dataset.name, card.dataset.ext, id);
        // Automatically focus the comment input box inside the modal
        setTimeout(() => document.getElementById('commentInput').focus(), 100);
      });
    });
  }

  // ═══ PREVIEW + COMMENTS ═══
  function openPreview(path, name, ext, fileId) {
    currentFileId = fileId;
    modalTitle.textContent = name;
    modalDownload.href = path;
    modalDownload.setAttribute('download', name);

    if (ext === 'pdf') {
      modalBody.innerHTML = `<iframe src="${path}"></iframe>`;
    } else if (ext === 'xlsx' || ext === 'xls') {
      modalBody.innerHTML = '<div class="spinner" style="margin:50px auto;"></div>';
      fetch(path).then(res => res.arrayBuffer()).then(buffer => {
        const wb = XLSX.read(buffer, {type: 'array'});
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const html = XLSX.utils.sheet_to_html(sheet);
        modalBody.innerHTML = `<div style="padding:16px; background:#fff; color:#000; overflow:auto; height: 100%; border-radius: 8px;">${html}</div>`;
      }).catch(err => {
        modalBody.innerHTML = '<div style="color:red; padding:20px;">Hujjatni o\'qishda xatolik yuz berdi.</div>';
      });
    } else if (ext === 'docx') {
      modalBody.innerHTML = '<div class="spinner" style="margin:50px auto;"></div>';
      fetch(path).then(res => res.arrayBuffer()).then(buffer => {
        return mammoth.convertToHtml({arrayBuffer: buffer});
      }).then(result => {
        modalBody.innerHTML = `<div style="padding:24px; background:#fff; color:#000; overflow:auto; height: 100%; border-radius: 8px; line-height: 1.6;">${result.value}</div>`;
      }).catch(err => {
        modalBody.innerHTML = '<div style="color:red; padding:20px;">Hujjatni o\'qishda xatolik yuz berdi.</div>';
      });
    } else {
      modalBody.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ext.startsWith('doc') ? '📘' : '📗'}</div>
          <h3>${name}</h3>
          <p>Ushbu ${ext.toUpperCase()} faylni faqat yuklab olish orqali ko'rish mumkin.</p>
          <a href="${path}" download="${name}" class="btn-upload" style="margin-top:16px;text-decoration:none;">⬇️ Yuklab olish</a>
        </div>
      `;
    }

    loadComments(fileId);
    previewModal.classList.add('show');
    commentInput.value = '';
  }

  async function loadComments(fileId) {
    commentsList.innerHTML = '<div class="spinner" style="margin:20px auto;"></div>';

    try {
      const res = await fetch(`/api/files/${fileId}/comments`);
      const data = await res.json();

      if (data.fileComment) {
        let html = `<div class="comment-item" style="border-color:var(--accent);background:var(--accent-glow);">
          <div class="comment-author">
            <div class="comment-author-icon">📝</div>
            <span class="comment-author-name">Bo'lim izohi</span>
          </div>
          <div class="comment-text">${escapeHtml(data.fileComment)}</div>
        </div>`;
        commentsList.innerHTML = html;
      } else {
        commentsList.innerHTML = '';
      }

      if (data.comments && data.comments.length > 0) {
        commentsList.innerHTML += data.comments.map(c => renderComment(c)).join('');
        commentsList.scrollTop = commentsList.scrollHeight;
      }

      if (!data.fileComment && (!data.comments || data.comments.length === 0)) {
        commentsList.innerHTML = '<div class="comments-empty">💬 Hali izoh yo\'q</div>';
      }
    } catch {
      commentsList.innerHTML = '<div class="comments-empty">Izohlarni yuklashda xatolik</div>';
    }
  }

  function renderComment(c) {
    const time = new Date(c.createdAt).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const roleLabel = c.role === 'admin' ? 'Rahbar' : 'Bo\'lim';
    return `
      <div class="comment-item">
        <div class="comment-author">
          <div class="comment-author-icon">${c.icon || '👤'}</div>
          <span class="comment-author-name">${escapeHtml(c.author)}</span>
          <span class="comment-author-role">${roleLabel}</span>
        </div>
        <div class="comment-text">${escapeHtml(c.text)}</div>
        <div class="comment-time">${time}</div>
      </div>`;
  }

  async function sendComment() {
    const text = commentInput.value.trim();
    if (!text || !currentFileId) return;

    commentSend.disabled = true;
    try {
      const res = await fetch(`/api/files/${currentFileId}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });

      if (!res.ok) throw new Error();

      const data = await res.json();
      // Remove empty state if present
      const emptyEl = commentsList.querySelector('.comments-empty');
      if (emptyEl) emptyEl.remove();

      commentsList.insertAdjacentHTML('beforeend', renderComment(data.comment));
      commentsList.scrollTop = commentsList.scrollHeight;
      commentInput.value = '';
      showToast('Izoh qo\'shildi', 'success');
    } catch {
      showToast('Izoh yuborishda xatolik', 'error');
    }
    commentSend.disabled = false;
  }

  // ═══ NOTIFICATIONS ═══
  async function loadNotifications() {
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json();

      if (data.totalUnseen > 0) {
        notifBadge.textContent = data.totalUnseen;
        notifBadge.style.display = 'flex';
      } else {
        notifBadge.style.display = 'none';
      }

      if (data.departments.length === 0) {
        notifList.innerHTML = '<div class="notif-empty">🎉 Yangi bildirishnomalar yo\'q</div>';
        return;
      }

      notifList.innerHTML = data.departments.map(dept => `
        <div class="notif-item" data-dept="${dept.department}">
          <div class="notif-icon">${departments.find(d => d.id === dept.department)?.icon || '📂'}</div>
          <div class="notif-text">
            <strong>${dept.name}</strong>
            <small>${dept.count} ta yangi fayl</small>
          </div>
        </div>
      `).join('');

      notifList.querySelectorAll('.notif-item').forEach(item => {
        item.addEventListener('click', () => {
          selectedDepartment = parseInt(item.dataset.dept);
          renderDepartments();
          loadFiles();
          notifDropdown.classList.remove('show');
          closeMobileSidebar();

          const deptData = departments.find(d => d.id === selectedDepartment);
          pageTitle.textContent = deptData ? `${deptData.icon} ${deptData.name}` : 'Barcha bo\'limlar';

          fetch('/api/notifications/mark-read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ department: selectedDepartment })
          }).then(() => loadNotifications());
        });
      });

      // Update Sidebar markers
      document.querySelectorAll('#departmentList .nav-item').forEach(item => {
        if (item.dataset.dept === 'all') return;
        const deptId = parseInt(item.dataset.dept);
        const hasUnseen = data.departments.find(d => d.department === deptId);
        let dot = item.querySelector('.unseen-dot');
        if (hasUnseen) {
          if (!dot) {
            dot = document.createElement('span');
            dot.className = 'unseen-dot';
            dot.style.cssText = 'width: 8px; height: 8px; background: var(--danger); border-radius: 50%; margin-left: auto; box-shadow: 0 0 5px var(--danger);';
            item.appendChild(dot);
          }
        } else {
          if (dot) dot.remove();
        }
      });
    } catch (err) {
      console.error('Notifications error:', err);
    }
  }

  function updateStatistics(files) {
    let statBox = document.getElementById('sidebarStats');
    if (!statBox) return;
    const totalFiles = files.length;
    let totalSize = 0;
    files.forEach(f => totalSize += f.size);
    
    statBox.innerHTML = `
      <div style="padding: 16px; background: linear-gradient(135deg, #6366f1, #06b6d4, #10b981); border-radius: 12px; color: #fff; box-shadow: 0 4px 15px rgba(16,185,129,0.3);">
        <div style="font-size: 13px; opacity: 0.95; margin-bottom: 8px; font-weight: 700; text-transform: uppercase;">📊 Statistika</div>
        <div style="display:flex; justify-content: space-between; align-items:center; margin-bottom: 4px;">
          <span style="font-size: 12px; opacity:0.9;">Fayllar soni:</span>
          <strong style="font-size: 15px; text-shadow: 0 1px 2px rgba(0,0,0,0.2);">${totalFiles} ta</strong>
        </div>
        <div style="display:flex; justify-content: space-between; align-items:center;">
          <span style="font-size: 12px; opacity:0.9;">Umumiy hajm:</span>
          <strong style="font-size: 15px; text-shadow: 0 1px 2px rgba(0,0,0,0.2);">${formatSize(totalSize)}</strong>
        </div>
      </div>
    `;
  }

  // ═══ EVENTS ═══
  function setupEvents() {
    sidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      mainContent.classList.toggle('expanded');
    });

    mobileMenuBtn?.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
      sidebarOverlay.classList.toggle('show');
    });

    sidebarOverlay.addEventListener('click', closeMobileSidebar);

    document.querySelectorAll('.section-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.section-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentCategory = tab.dataset.category;
        sectionTitle.textContent = currentCategory === 'kunlik' ? '📅 Kunlik ma\'lumotnoma' : '📎 Qo\'shimcha ma\'lumotlar';
        loadFiles();
      });
    });

    flatpickr("#dateFilter", {
      dateFormat: "Y-m-d",
      placeholder: "Sana...",
      onChange: function(selectedDates, dateStr) {
        selectedDate = dateStr;
        loadFiles();
      }
    });

    // document.getElementById('timeFilter')?.addEventListener('change', loadFiles);
    // document.getElementById('sortFilter')?.addEventListener('change', loadFiles);

    clearDateBtn.addEventListener('click', () => {
      document.querySelector('#dateFilter')._flatpickr.clear();
      selectedDate = '';
      loadFiles();
    });

    let searchTimeout;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        searchQuery = searchInput.value.trim();
        loadFiles();
      }, 400);
    });

    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifDropdown.classList.toggle('show');
    });

    document.addEventListener('click', (e) => {
      if (!notifDropdown.contains(e.target) && e.target !== notifBtn) {
        notifDropdown.classList.remove('show');
      }
    });

    markAllRead.addEventListener('click', async () => {
      const allFileIds = [];
      const res = await fetch('/api/files');
      const files = await res.json();
      files.forEach(f => { if (!f.seen) allFileIds.push(f.id); });

      if (allFileIds.length > 0) {
        await fetch('/api/notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileIds: allFileIds })
        });
        loadNotifications();
        loadFiles();
        showToast('Barcha fayllar o\'qilgan deb belgilandi', 'success');
      }
    });

    themeToggle.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      document.documentElement.setAttribute('data-theme', isDark ? '' : 'dark');
      localStorage.setItem('theme', isDark ? 'light' : 'dark');
      themeToggle.textContent = isDark ? '🌙' : '☀️';
    });

    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/logout');
      window.location.href = '/';
    });

    modalClose.addEventListener('click', () => {
      previewModal.classList.remove('show');
      currentFileId = null;
    });
    previewModal.addEventListener('click', (e) => {
      if (e.target === previewModal) {
        previewModal.classList.remove('show');
        currentFileId = null;
      }
    });

    // Comment send
    commentSend.addEventListener('click', sendComment);
    commentInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendComment();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        previewModal.classList.remove('show');
        notifDropdown.classList.remove('show');
        currentFileId = null;
      }
    });
  }

  // ═══ HELPERS ═══
  function closeMobileSidebar() {
    sidebar.classList.remove('mobile-open');
    sidebarOverlay.classList.remove('show');
  }

  function handleResize() {
    if (window.innerWidth <= 768) {
      mobileMenuBtn.style.display = 'flex';
      sidebar.classList.remove('collapsed');
    } else {
      mobileMenuBtn.style.display = 'none';
      sidebar.classList.remove('mobile-open');
      sidebarOverlay.classList.remove('show');
    }
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function showToast(msg, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : '❌'}</span><span>${msg}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
  }

  init();
})();
