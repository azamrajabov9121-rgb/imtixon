const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// ─── Middleware ───
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'dashboard-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Data paths ───
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const FILES_FILE = path.join(DATA_DIR, 'files.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Ensure directories exist
[DATA_DIR, UPLOADS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ─── Helper: read/write JSON ───
function readJSON(filepath) {
  if (!fs.existsSync(filepath)) return [];
  return JSON.parse(fs.readFileSync(filepath, 'utf-8'));
}
function writeJSON(filepath, data) {
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
}

// ─── Seed users on first run ───
function seedUsers() {
  if (fs.existsSync(USERS_FILE)) return;
  const departments = [
    { id: 1, name: "Harakat xavfsizligi (URB)", icon: "🛡️" },
    { id: 2, name: "Tashish va bekat ishlari", icon: "🚉" },
    { id: 3, name: "Yuk va tijorat", icon: "📦" },
    { id: 4, name: "Hisob va statistika", icon: "📈" },
    { id: 5, name: "Mehnat muhofazasi", icon: "👷" },
    { id: 6, name: "Xodimlar va ijtimoiy masalalar", icon: "👥" },
    { id: 7, name: "Raqamlashtirish", icon: "💻" },
    { id: 8, name: "Marketing", icon: "📢" },
    { id: 9, name: "Lokomotiv xo'jaligi", icon: "🚂" },
    { id: 10, name: "Vagon xo'jaligi", icon: "🚃" },
    { id: 11, name: "Yo'l xo'jaligi", icon: "🛤️" },
    { id: 12, name: "Signallashtirish va aloqa xo'jaligi", icon: "📡" },
    { id: 13, name: "Elektr ta'minoti xo'jaligi", icon: "⚡" },
    { id: 14, name: "Moliya bo'limi", icon: "💰" },
    { id: 15, name: "Iqtisod bo'limi", icon: "📊" }
  ];

  const salt = bcrypt.genSaltSync(10);
  const users = [
    {
      id: 0,
      username: 'admin',
      password: bcrypt.hashSync('admin123', salt),
      role: 'admin',
      name: 'Rahbar',
      department: null,
      icon: '👔'
    },
    ...departments.map(dep => ({
      id: dep.id,
      username: `bolim${dep.id}`,
      password: bcrypt.hashSync('bolim123', salt),
      role: 'user',
      name: dep.name,
      department: dep.id,
      departmentName: dep.name,
      icon: dep.icon
    }))
  ];
  writeJSON(USERS_FILE, users);
  console.log('✅ Users seeded successfully');
}

function seedFiles() {
  if (!fs.existsSync(FILES_FILE)) {
    writeJSON(FILES_FILE, []);
  }
}

seedUsers();
seedFiles();

// ─── Multer config ───
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userDir = path.join(UPLOADS_DIR, `dept_${req.session.user.department}`);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.xls', '.xlsx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Faqat PDF, DOC, DOCX, XLS, XLSX fayllar qabul qilinadi'));
  }
});

// ─── Auth middleware ───
function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
}

function requireAdmin(req, res, next) {
  if (req.session?.user?.role === 'admin') return next();
  res.status(403).json({ error: 'Ruxsat yo\'q' });
}

// ═══════════════════════════════════════
//  API ROUTES
// ═══════════════════════════════════════

// ── Login ──
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.username === username);

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Login yoki parol noto'g'ri" });
  }

  req.session.user = {
    id: user.id,
    username: user.username,
    role: user.role,
    name: user.name,
    department: user.department,
    departmentName: user.departmentName || null,
    icon: user.icon
  };

  res.json({
    success: true,
    user: req.session.user
  });
});

// ── Logout ──
app.get('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// ── Current user ──
app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: req.session.user });
});

// ── Get departments list ──
app.get('/api/departments', requireAuth, (req, res) => {
  const users = readJSON(USERS_FILE);
  const depts = users.filter(u => u.role === 'user').map(u => ({
    id: u.department,
    name: u.departmentName || u.name,
    icon: u.icon
  }));
  res.json(depts);
});

// ── Upload file ──
app.post('/api/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Fayl tanlanmagan' });

  const files = readJSON(FILES_FILE);
  let safeOriginalName;
  try {
    safeOriginalName = decodeURIComponent(req.file.originalname);
  } catch (e) {
    safeOriginalName = req.file.originalname;
  }
  
  const newFile = {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    originalName: safeOriginalName,
    storedName: req.file.filename,
    path: `/uploads/dept_${req.session.user.department}/${req.file.filename}`,
    size: req.file.size,
    mimetype: req.file.mimetype,
    extension: path.extname(safeOriginalName).toLowerCase(),
    department: req.session.user.department,
    departmentName: req.session.user.departmentName || req.session.user.name,
    category: req.body.category || 'kunlik',
    uploadedBy: req.session.user.username,
    uploadedAt: new Date().toISOString(),
    date: req.body.date || new Date().toISOString().split('T')[0],
    seen: false,
    comment: req.body.comment || '',
    comments: []
  };

  files.push(newFile);
  writeJSON(FILES_FILE, files);
  res.json({ success: true, file: newFile });
});

// ── Get files ──
app.get('/api/files', requireAuth, (req, res) => {
  let files = readJSON(FILES_FILE);
  const { department, date, category, search } = req.query;

  // Regular user can only see own files
  if (req.session.user.role === 'user') {
    files = files.filter(f => f.department === req.session.user.department);
  }

  if (department) files = files.filter(f => f.department === parseInt(department));
  if (date) files = files.filter(f => f.date === date);
  if (category) files = files.filter(f => f.category === category);
  if (search) {
    const q = search.toLowerCase();
    files = files.filter(f => f.originalName.toLowerCase().includes(q) || f.departmentName.toLowerCase().includes(q));
  }

  // Sort by newest first
  files.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  res.json(files);
});

// ── Delete file ──
app.delete('/api/files/:id', requireAuth, (req, res) => {
  let files = readJSON(FILES_FILE);
  const file = files.find(f => f.id === req.params.id);
  if (!file) return res.status(404).json({ error: 'Fayl topilmadi' });

  // Only owner or admin can delete
  if (req.session.user.role !== 'admin' && file.department !== req.session.user.department) {
    return res.status(403).json({ error: 'Ruxsat yo\'q' });
  }

  // Delete physical file
  const filePath = path.join(__dirname, file.path);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  files = files.filter(f => f.id !== req.params.id);
  writeJSON(FILES_FILE, files);
  res.json({ success: true });
});

// ── Notifications (admin only) ──
app.get('/api/notifications', requireAuth, requireAdmin, (req, res) => {
  const files = readJSON(FILES_FILE);
  const unseen = files.filter(f => !f.seen);
  const grouped = {};
  unseen.forEach(f => {
    if (!grouped[f.department]) {
      grouped[f.department] = { department: f.department, name: f.departmentName, count: 0, files: [] };
    }
    grouped[f.department].count++;
    grouped[f.department].files.push({ id: f.id, name: f.originalName, date: f.date, category: f.category });
  });

  res.json({
    totalUnseen: unseen.length,
    departments: Object.values(grouped)
  });
});

// ── Mark files as seen ──
app.post('/api/notifications/mark-read', requireAuth, requireAdmin, (req, res) => {
  const { fileIds, department } = req.body;
  let files = readJSON(FILES_FILE);

  if (fileIds && Array.isArray(fileIds)) {
    files = files.map(f => fileIds.includes(f.id) ? { ...f, seen: true } : f);
  } else if (department) {
    files = files.map(f => f.department === parseInt(department) ? { ...f, seen: true } : f);
  }

  writeJSON(FILES_FILE, files);
  res.json({ success: true });
});

// ── Add comment to file ──
app.post('/api/files/:id/comment', requireAuth, (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) return res.status(400).json({ error: 'Izoh matni kerak' });

  let files = readJSON(FILES_FILE);
  const file = files.find(f => f.id === req.params.id);
  if (!file) return res.status(404).json({ error: 'Fayl topilmadi' });

  if (!file.comments) file.comments = [];
  const newComment = {
    id: Date.now().toString(36),
    text: text.trim(),
    author: req.session.user.name,
    role: req.session.user.role,
    icon: req.session.user.icon || '👤',
    createdAt: new Date().toISOString()
  };
  file.comments.push(newComment);
  writeJSON(FILES_FILE, files);
  res.json({ success: true, comment: newComment });
});

// ── Get file comments ──
app.get('/api/files/:id/comments', requireAuth, (req, res) => {
  const files = readJSON(FILES_FILE);
  const file = files.find(f => f.id === req.params.id);
  if (!file) return res.status(404).json({ error: 'Fayl topilmadi' });
  res.json({ comments: file.comments || [], fileComment: file.comment || '' });
});

// ── Serve pages ──
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', requireAuth, requireAdmin, (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/dashboard', requireAuth, (req, res) => res.sendFile(path.join(__dirname, 'public', 'user.html')));

// ── Error handler ──
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: 'Fayl hajmi 10MB dan oshmasligi kerak' });
  }
  console.error(err);
  res.status(500).json({ error: err.message || 'Server xatoligi' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Server ishga tushdi: http://localhost:${PORT}`);
  console.log(`📋 Admin: admin / admin123`);
  console.log(`📋 Bo'lim: bolim1-12 / bolim123\n`);
});
