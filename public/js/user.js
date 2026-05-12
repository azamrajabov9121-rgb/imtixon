// ═══════════════════════════════════════
//  USER DASHBOARD — JavaScript
// ═══════════════════════════════════════

(function () {
  // ── State ──
  let currentUser = null;
  let currentCategory = 'kunlik';
  let selectedDate = '';
  let currentFileId = null;

  // ── DOM Elements ──
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.getElementById('mainContent');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const pageTitle = document.getElementById('pageTitle');
  const userAvatar = document.getElementById('userAvatar');
  const userName = document.getElementById('userName');
  const userDept = document.getElementById('userDept');
  const uploadArea = document.getElementById('uploadArea');
  const fileInput = document.getElementById('fileInput');
  const fileComment = document.getElementById('fileComment');
  const uploadProgress = document.getElementById('uploadProgress');
  const progressBar = document.getElementById('progressBar');
  const uploadStatus = document.getElementById('uploadStatus');
  const filesBody = document.getElementById('filesBody');
  const emptyState = document.getElementById('emptyState');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const dateFilter = document.getElementById('dateFilter');
  const clearDateBtn = document.getElementById('clearDate');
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
  const navKunlik = document.getElementById('navKunlik');
  const navQoshimcha = document.getElementById('navQoshimcha');
  const tableTitle = document.getElementById('tableTitle');

  // ═══ INIT ═══
  async function init() {
    try {
      const res = await fetch('/api/me');
      if (!res.ok) { window.location.href = '/'; return; }
      const data = await res.json();
      currentUser = data.user;
      if (currentUser.role === 'admin') { window.location.href = '/admin'; return; }

      userAvatar.textContent = currentUser.icon || '👤';
      userName.textContent = currentUser.name;
      userDept.textContent = currentUser.departmentName || `Bo'lim ${currentUser.department}`;
    } catch { window.location.href = '/'; return; }

    loadFiles();
    setupEvents();

    if (localStorage.getItem('theme') === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      themeToggle.textContent = '☀️';
    }

    handleResize();
    window.addEventListener('resize', handleResize);
  }

  // ═══ FILES ═══
  async function loadFiles() {
    filesBody.innerHTML = '';
    emptyState.style.display = 'none';
    loadingSpinner.style.display = 'block';
    document.getElementById('filesTable').style.display = 'none';

    const params = new URLSearchParams();
    params.set('category', currentCategory);
    if (selectedDate) params.set('date', selectedDate);

    try {
      const res = await fetch(`/api/files?${params}`);
      const files = await res.json();
      loadingSpinner.style.display = 'none';

      if (files.length === 0) {
        emptyState.style.display = 'block';
        return;
      }

      document.getElementById('filesTable').style.display = 'table';
      renderTable(files);
    } catch (err) {
      loadingSpinner.style.display = 'none';
      emptyState.style.display = 'block';
      console.error('Files load error:', err);
    }
  }

  function renderTable(files) {
    filesBody.innerHTML = files.map((file, idx) => {
      const ext = file.extension.replace('.', '');
      const extClass = ext.startsWith('doc') ? 'ext-doc' : (ext === 'pdf' ? 'ext-pdf' : 'ext-xls');
      const date = new Date(file.uploadedAt).toLocaleDateString('uz-UZ');
      const size = formatSize(file.size);
      const commentsCount = (file.comments && file.comments.length) || 0;
      const commentsBadge = commentsCount > 0 ? ` <span style="font-size:11px;color:var(--text-secondary);">💬${commentsCount}</span>` : '';
      const statusBadge = file.seen ? `<span style="background:#dcfce7; color:#16a34a; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight:600; margin-left:8px;">Ko'rilgan</span>` : `<span style="background:#fef08a; color:#854d0e; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight:600; margin-left:8px;">Ko'rilmagan</span>`;

      return `
        <tr data-id="${file.id}">
          <td style="font-weight:600;color:var(--text-secondary);">${idx + 1}</td>
          <td>${date}</td>
          <td>
            <div class="file-icon">
              <div class="file-ext ${extClass}">${ext.toUpperCase()}</div>
              <div>
                <div style="font-weight:500;">${escapeHtml(file.originalName)}${commentsBadge}${statusBadge}</div>
                <div style="font-size:11px;color:var(--text-secondary);">${size}</div>
              </div>
            </div>
          </td>
          <td style="max-width: 250px; font-size: 12px; color: var(--text-primary); white-space: normal; line-height: 1.4;">
             ${escapeHtml(file.comment) || '-'}
          </td>
          <td>${size}</td>
          <td>
            <div class="action-btns">
              <button class="action-btn view-btn" data-id="${file.id}" data-path="${file.path}" data-name="${file.originalName}" data-ext="${ext}" title="Ko'rish">👁️</button>
              <a class="action-btn" href="${file.path}" download="${file.originalName}" title="Yuklab olish">⬇️</a>
              <button class="action-btn danger delete-btn" data-id="${file.id}" title="O'chirish">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    filesBody.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => openPreview(btn.dataset.path, btn.dataset.name, btn.dataset.ext, btn.dataset.id));
    });

    filesBody.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => deleteFile(btn.dataset.id));
    });

    filesBody.querySelectorAll('.card-cmt-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const input = document.querySelector(`.card-cmt-input[data-id="${id}"]`);
        const text = input.value.trim();
        if (!text) return;

        btn.disabled = true;
        try {
          const res = await fetch(`/api/files/${id}/comment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
          });
          if (!res.ok) throw new Error();
          showToast('Izoh qo\'shildi', 'success');
          loadFiles();
        } catch {
          showToast('Izoh yuborishda xatolik', 'error');
          btn.disabled = false;
        }
      });
    });

    filesBody.querySelectorAll('.card-cmt-input').forEach(inp => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          document.querySelector(`.card-cmt-btn[data-id="${inp.dataset.id}"]`).click();
        }
      });
    });
  }

  // ═══ UPLOAD ═══
  let pendingUploadFile = null;

  function setupUpload() {
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('drag-over');
    });

    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('drag-over');
    });

    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('drag-over');
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        pendingUploadFile = files[0];
        document.querySelector('.upload-area p').textContent = `Tanlangan fayl: ${pendingUploadFile.name}`;
      }
    });

    document.getElementById('selectFileBtn').addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files.length > 0) {
        pendingUploadFile = fileInput.files[0];
        document.querySelector('.upload-area p').textContent = `Tanlangan fayl: ${pendingUploadFile.name}`;
      }
    });
    
    document.getElementById('submitUploadBtn').addEventListener('click', () => {
      if (pendingUploadFile) {
        uploadFile(pendingUploadFile);
      } else {
        showToast('Iltimos, oldin fayl tanlang', 'error');
      }
    });
  }

  async function uploadFile(file) {
    const allowed = ['.pdf', '.doc', '.docx', '.xls', '.xlsx'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) {
      showToast('Faqat PDF, DOC, DOCX, XLS, XLSX fayllar qabul qilinadi', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Fayl hajmi 10MB dan oshmasligi kerak', 'error');
      return;
    }

    uploadProgress.style.display = 'block';
    progressBar.style.width = '0%';
    uploadStatus.textContent = 'Yuklanmoqda...';

    const formData = new FormData();
    formData.append('file', file, encodeURIComponent(file.name));
    formData.append('category', currentCategory);
    formData.append('date', new Date().toISOString().split('T')[0]);
    formData.append('comment', fileComment.value.trim());

    try {
      let progress = 0;
      const progressInterval = setInterval(() => {
        progress += Math.random() * 20;
        if (progress > 90) progress = 90;
        progressBar.style.width = progress + '%';
      }, 200);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      clearInterval(progressInterval);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }

      progressBar.style.width = '100%';
      uploadStatus.textContent = 'Muvaffaqiyatli yuklandi!';
      showToast('Fayl muvaffaqiyatli yuklandi', 'success');

      setTimeout(() => {
        uploadProgress.style.display = 'none';
        progressBar.style.width = '0%';
      }, 1500);

      pendingUploadFile = null;
      fileInput.value = '';
      fileComment.value = '';
      document.querySelector('.upload-area p').textContent = 'yoki tanlash uchun bosing';
      loadFiles();
    } catch (err) {
      uploadProgress.style.display = 'none';
      showToast(err.message || 'Yuklashda xatolik', 'error');
    }
  }

  // ═══ DELETE ═══
  async function deleteFile(id) {
    if (!confirm("Bu faylni o'chirishni xohlaysizmi?")) return;

    try {
      const res = await fetch(`/api/files/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      showToast("Fayl o'chirildi", 'success');
      loadFiles();
    } catch (err) {
      showToast(err.message || "O'chirishda xatolik", 'error');
    }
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

      let html = '';
      if (data.fileComment) {
        html += `<div class="comment-item" style="border-color:var(--accent);background:var(--accent-glow);">
          <div class="comment-author">
            <div class="comment-author-icon">📝</div>
            <span class="comment-author-name">Yuklash izohi</span>
          </div>
          <div class="comment-text">${escapeHtml(data.fileComment)}</div>
        </div>`;
      }

      if (data.comments && data.comments.length > 0) {
        html += data.comments.map(c => renderComment(c)).join('');
      }

      if (!html) {
        commentsList.innerHTML = '<div class="comments-empty">💬 Hali izoh yo\'q</div>';
      } else {
        commentsList.innerHTML = html;
        commentsList.scrollTop = commentsList.scrollHeight;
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

  // ═══ EVENTS ═══
  function setupEvents() {
    setupUpload();

    sidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      mainContent.classList.toggle('expanded');
    });

    mobileMenuBtn?.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
      sidebarOverlay.classList.toggle('show');
    });

    sidebarOverlay.addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
      sidebarOverlay.classList.remove('show');
    });

    navKunlik.addEventListener('click', () => {
      currentCategory = 'kunlik';
      navKunlik.classList.add('active');
      navQoshimcha.classList.remove('active');
      pageTitle.textContent = "Kunlik ma'lumotnoma";
      tableTitle.textContent = "📋 Kunlik fayllar";
      loadFiles();
      closeMobileSidebar();
    });

    navQoshimcha.addEventListener('click', () => {
      currentCategory = 'qoshimcha';
      navQoshimcha.classList.add('active');
      navKunlik.classList.remove('active');
      pageTitle.textContent = "Qo'shimcha ma'lumotlar";
      tableTitle.textContent = "📋 Qo'shimcha fayllar";
      loadFiles();
      closeMobileSidebar();
    });

    flatpickr("#dateFilter", {
      dateFormat: "Y-m-d",
      placeholder: "Sanani tanlang...",
      onChange: function(selectedDates, dateStr, instance) {
        selectedDate = dateStr;
        loadFiles();
      }
    });

    clearDateBtn.addEventListener('click', () => {
      document.querySelector('#dateFilter')._flatpickr.clear();
      selectedDate = '';
      loadFiles();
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
