/**
 * SC-07 ユーザー管理・アカウント作成画面 JavaScript
 * - ユーザー一覧表示（ユーザー名・メールアドレス・権限・状態・操作）
 * - ユーザー追加ダイアログ（ユーザー名・メールアドレス・権限・初期パスワード）
 * - ユーザー編集ダイアログ（ユーザー名・メールアドレス・権限・状態・パスワード再設定）
 * - バリデーション（必須未入力、メール重複、パスワード半角英数字8文字以上、最後の有効な管理者の無効化禁止）
 */
document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('usersTableBody');
  const addModal = document.getElementById('userAddModal');
  const editModal = document.getElementById('userEditModal');

  function renderUsersTable() {
    const users = InventoryCommon.getUsers();
    tbody.innerHTML = '';

    users.forEach(user => {
      const tr = document.createElement('tr');
      const roleText = user.role === 'admin' ? '管理者' : '一般ユーザー';
      const statusText = user.active ? '有効' : '無効';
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
  }

  function isValidPassword(pw) {
    // 半角英数字8文字以上
    return /^[A-Za-z0-9]{8,}$/.test(pw);
  }

  // ユーザー追加モーダルを開く
  document.getElementById('openAddUserModalBtn').addEventListener('click', () => {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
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

  // ユーザー追加登録処理
  document.getElementById('userAddForm').addEventListener('submit', (e) => {
    e.preventDefault();
    clearAddErrors();

    const name = document.getElementById('addUserName').value.trim();
    const email = document.getElementById('addUserEmail').value.trim();
    const role = document.getElementById('addUserRole').value;
    const password = document.getElementById('addUserPassword').value;

    let hasError = false;
    const users = InventoryCommon.getUsers();

    if (!name) {
      InventoryCommon.setFieldError('addUserName', 'errAddUserName', 'ユーザー名を入力してください。');
      hasError = true;
    }
    if (!email) {
      InventoryCommon.setFieldError('addUserEmail', 'errAddUserEmail', 'メールアドレスを入力してください。');
      hasError = true;
    } else if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      InventoryCommon.setFieldError('addUserEmail', 'errAddUserEmail', 'メールアドレスが既に登録されています。');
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

    users.push({
      id: Date.now(),
      name,
      email,
      role,
      active: true
    });
    InventoryCommon.saveUsers(users);
    addModal.classList.remove('show');
    renderUsersTable();
    InventoryCommon.showToast(`ユーザーを追加しました（${name}）`);
  });

  // ユーザー編集モーダルを開く
  function openEditModal(userId) {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    const user = InventoryCommon.getUsers().find(u => u.id === userId);
    if (!user) return;

    clearEditErrors();
    document.getElementById('editUserId').value = String(user.id);
    document.getElementById('editUserName').value = user.name;
    document.getElementById('editUserEmail').value = user.email;
    document.getElementById('editUserRole').value = user.role;
    document.getElementById('editUserStatus').value = user.active ? 'active' : 'inactive';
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

  // ユーザー編集保存
  document.getElementById('userEditForm').addEventListener('submit', (e) => {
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
    const users = InventoryCommon.getUsers();

    if (!name) {
      InventoryCommon.setFieldError('editUserName', 'errEditUserName', 'ユーザー名を入力してください。');
      hasError = true;
    }
    if (!email) {
      InventoryCommon.setFieldError('editUserEmail', 'errEditUserEmail', 'メールアドレスを入力してください。');
      hasError = true;
    } else if (users.some(u => u.id !== userId && u.email.toLowerCase() === email.toLowerCase())) {
      InventoryCommon.setFieldError('editUserEmail', 'errEditUserEmail', 'メールアドレスが既に登録されています。');
      hasError = true;
    }
    if (newPassword && !isValidPassword(newPassword)) {
      InventoryCommon.setFieldError('editUserNewPassword', 'errEditUserNewPassword', 'パスワードは半角英数字8文字以上で入力してください。');
      hasError = true;
    }
    if (hasError) return;

    // 最後の有効な管理者の無効化・権限変更チェック
    const activeAdmins = users.filter(u => u.role === 'admin' && u.active);
    const targetUser = users.find(u => u.id === userId);
    const wasActiveAdmin = targetUser && targetUser.role === 'admin' && targetUser.active;
    const willBeActiveAdmin = role === 'admin' && isActive;

    if (wasActiveAdmin && !willBeActiveAdmin && activeAdmins.length <= 1) {
      InventoryCommon.showAlert('editUserModalError', '最後の有効な管理者は無効化できません。', 'error');
      return;
    }

    const idx = users.findIndex(u => u.id === userId);
    if (idx !== -1) {
      users[idx] = {
        ...users[idx],
        name,
        email,
        role,
        active: isActive
      };
      InventoryCommon.saveUsers(users);
    }

    editModal.classList.remove('show');
    renderUsersTable();
    InventoryCommon.showToast('ユーザー情報を更新しました');
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  InventoryCommon.initLayout((role) => {
    if (role !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません（管理者専用画面です）', 'error');
    }
  });

  renderUsersTable();
});
