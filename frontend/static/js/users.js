/**
 * ユーザー管理・アカウント作成画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('usersTableBody');
  const addModal = document.getElementById('userAddModal');
  const editModal = document.getElementById('userEditModal');
  let currentUsers = [];

  // 1. Flask (/api/users) から一覧を取得して描画
  async function renderUsersTable() {
    try {
      const res = await fetch('/api/users');
      if (!res.ok) throw new Error('ユーザー一覧の取得に失敗しました');
      currentUsers = await res.json();

      tbody.innerHTML = '';
      currentUsers.forEach(user => {
        const tr = document.createElement('tr');
        const roleText = user.is_administrator ? '管理者' : '一般ユーザー';
        const statusText = user.is_active ? '有効' : '無効';
        tr.innerHTML = `
          <td>${escapeHtml(user.name)}</td>
          <td>${escapeHtml(user.email)}</td>
          <td>${roleText}</td>
          <td>${statusText}</td>
          <td><button type="button" class="btn-link edit-user-btn" data-id="${user.id}">編集</button></td>
        `;
        tbody.appendChild(tr);
      });

      tbody.querySelectorAll('.edit-user-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          openEditModal(Number(btn.dataset.id));
        });
      });
    } catch (err) {
      InventoryCommon.showAlert('usersPageErrorAlert', err.message, 'error');
    }
  }

  function isValidPassword(pw) {
    return /^[A-Za-z0-9]{8,}$/.test(pw);
  }

  // ユーザー追加モーダルを開く
  document.getElementById('openAddUserModalBtn').addEventListener('click', () => {
    document.getElementById('userAddForm').reset();
    clearAddErrors();
    addModal.classList.add('show');
  });

  function clearAddErrors() {
    [
      ['addUserName', 'errAddUserName'],
      ['addUserEmail', 'errAddUserEmail'],
      ['addUserRole', 'errAddUserRole'],
      ['addUserPassword', 'errAddUserPassword']
    ].forEach(([inp, err]) => InventoryCommon.clearFieldError(inp, err));
  }

  document.getElementById('closeAddUserModalBtn').addEventListener('click', () => addModal.classList.remove('show'));
  document.getElementById('cancelAddUserBtn').addEventListener('click', () => addModal.classList.remove('show'));

  // 2. ユーザー追加登録処理 (POST /api/users)
  document.getElementById('userAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAddErrors();

    const name = document.getElementById('addUserName').value.trim();
    const email = document.getElementById('addUserEmail').value.trim();
    const role = document.getElementById('addUserRole').value;
    const password = document.getElementById('addUserPassword').value;

    let hasError = false;
    if (!name) {
      InventoryCommon.setFieldError('addUserName', 'errAddUserName', 'ユーザー名を入力してください。');
      hasError = true;
    }
    if (!email) {
      InventoryCommon.setFieldError('addUserEmail', 'errAddUserEmail', 'メールアドレスを入力してください。');
      hasError = true;
    }
    if (!role) {
      InventoryCommon.setFieldError('addUserRole', 'errAddUserRole', '権限を選択してください。');
      hasError = true;
    }
    if (!password) {
      InventoryCommon.setFieldError('addUserPassword', 'errAddUserPassword', '初期パスワードを入力してください。');
      hasError = true;
    } else if (!isValidPassword(password)) {
      InventoryCommon.setFieldError('addUserPassword', 'errAddUserPassword', 'パスワードは半角英数字8文字以上で入力してください。');
      hasError = true;
    }
    if (hasError) return;

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          is_administrator: role === 'admin',
          password
        })
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          InventoryCommon.setFieldError('addUserEmail', 'errAddUserEmail', data.message);
        } else {
          InventoryCommon.showAlert('usersPageErrorAlert', data.message, 'error');
        }
        return;
      }

      addModal.classList.remove('show');
      await renderUsersTable();
      InventoryCommon.showToast(`ユーザーを追加しました（${name}）`);
    } catch (err) {
      InventoryCommon.showAlert('usersPageErrorAlert', '通信エラーが発生しました', 'error');
    }
  });

  // ユーザー編集モーダルを開く
  function openEditModal(userId) {
    const user = currentUsers.find(u => u.id === userId);
    if (!user) return;

    clearEditErrors();
    document.getElementById('editUserId').value = String(user.id);
    document.getElementById('editUserName').value = user.name;
    document.getElementById('editUserEmail').value = user.email;
    document.getElementById('editUserRole').value = user.is_administrator ? 'admin' : 'user';
    document.getElementById('editUserStatus').value = user.is_active ? 'active' : 'inactive';
    document.getElementById('editUserNewPassword').value = '';
    editModal.classList.add('show');
  }

  function clearEditErrors() {
    InventoryCommon.hideAlert('editUserModalError');
    [
      ['editUserName', 'errEditUserName'],
      ['editUserEmail', 'errEditUserEmail'],
      ['editUserNewPassword', 'errEditUserNewPassword']
    ].forEach(([inp, err]) => InventoryCommon.clearFieldError(inp, err));
  }

  document.getElementById('closeEditUserModalBtn').addEventListener('click', () => editModal.classList.remove('show'));
  document.getElementById('cancelEditUserBtn').addEventListener('click', () => editModal.classList.remove('show'));

  // 3. ユーザー編集保存 (PUT /api/users/<id>, /status, /password)
  document.getElementById('userEditForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearEditErrors();
    InventoryCommon.hideAlert('usersPageErrorAlert');

    const userId = Number(document.getElementById('editUserId').value);
    const name = document.getElementById('editUserName').value.trim();
    const email = document.getElementById('editUserEmail').value.trim();
    const role = document.getElementById('editUserRole').value;
    const isActive = document.getElementById('editUserStatus').value === 'active';
    const newPassword = document.getElementById('editUserNewPassword').value;

    let hasError = false;
    if (!name) {
      InventoryCommon.setFieldError('editUserName', 'errEditUserName', 'ユーザー名を入力してください。');
      hasError = true;
    }
    if (!email) {
      InventoryCommon.setFieldError('editUserEmail', 'errEditUserEmail', 'メールアドレスを入力してください。');
      hasError = true;
    }
    if (newPassword && !isValidPassword(newPassword)) {
      InventoryCommon.setFieldError('editUserNewPassword', 'errEditUserNewPassword', 'パスワードは半角英数字8文字以上で入力してください。');
      hasError = true;
    }
    if (hasError) return;

    try {
      // ① 基本情報・権限の更新
      const resInfo = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, is_administrator: role === 'admin' })
      });
      if (!resInfo.ok) {
        const d = await resInfo.json();
        InventoryCommon.showAlert('editUserModalError', d.message, 'error');
        return;
      }

      // ② 有効/無効状態の更新
      const resStatus = await fetch(`/api/users/${userId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: isActive })
      });
      if (!resStatus.ok) {
        const d = await resStatus.json();
        InventoryCommon.showAlert('editUserModalError', d.message, 'error');
        return;
      }

      // ③ 新しいパスワードが入力されていれば再設定
      if (newPassword) {
        const resPw = await fetch(`/api/users/${userId}/password`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: newPassword })
        });
        if (!resPw.ok) {
          const d = await resPw.json();
          InventoryCommon.showAlert('editUserModalError', d.message, 'error');
          return;
        }
      }

      editModal.classList.remove('show');
      await renderUsersTable();
      InventoryCommon.showToast('ユーザー情報を更新しました');
    } catch (err) {
      InventoryCommon.showAlert('editUserModalError', '更新処理中に通信エラーが発生しました', 'error');
    }
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  renderUsersTable();
});
