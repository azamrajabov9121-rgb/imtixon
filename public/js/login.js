// ── Login page logic ──
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btnLogin');
  const errorEl = document.getElementById('loginError');

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  if (!username || !password) {
    showError("Login va parolni kiriting");
    return;
  }

  btn.textContent = 'Kirish...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();

    if (!res.ok) {
      showError(data.error || "Xatolik yuz berdi");
      btn.textContent = 'Kirish';
      btn.disabled = false;
      return;
    }

    // Redirect based on role
    if (data.user.role === 'admin') {
      window.location.href = '/admin';
    } else {
      window.location.href = '/dashboard';
    }
  } catch (err) {
    showError("Server bilan bog'lanib bo'lmadi");
    btn.textContent = 'Kirish';
    btn.disabled = false;
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.style.display = 'block';
    setTimeout(() => { errorEl.style.display = 'none'; }, 4000);
  }
});
