/**
 * SC-01 ログイン画面 JavaScript
 * - パスワード表示・非表示切替
 * - 入力チェックおよび認証処理（※バックエンド連携時はFlaskのPOST /loginへ送信）
 */
document.addEventListener('DOMContentLoaded', () => {
  InventoryCommon.initSampleData();

  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');
  const toggleBtn = document.getElementById('togglePasswordBtn');

  // パスワード表示切替
  toggleBtn.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    toggleBtn.textContent = isPassword ? '非表示' : '表示';
  });

  // ログインフォーム送信
  form.addEventListener('submit', (e) => {
    // プレビュー動作確認用のフロントエンド仮認証処理
    // ※Flask連携時は form の action="/login" method="post" で送信するか fetch で認証
    if (form.dataset.previewMode === 'true') {
      e.preventDefault();
      InventoryCommon.hideAlert('loginErrorAlert');
      InventoryCommon.clearFieldError('loginEmail', 'loginEmailError');
      InventoryCommon.clearFieldError('loginPassword', 'loginPasswordError');

      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let hasError = false;

      if (!email) {
        InventoryCommon.setFieldError('loginEmail', 'loginEmailError', 'メールアドレスを入力してください。');
        hasError = true;
      }
      if (!password) {
        InventoryCommon.setFieldError('loginPassword', 'loginPasswordError', 'パスワードを入力してください。');
        hasError = true;
      }
      if (hasError) return;

      // サンプル認証判定（admin@example.com / user01@example.com）
      if (email === 'admin@example.com' && password.length >= 4) {
        InventoryCommon.setRoleAndUser('admin', 'admin');
        window.location.href = 'inventory.html';
      } else if (email === 'user01@example.com' && password.length >= 4) {
        InventoryCommon.setRoleAndUser('user', 'user01');
        window.location.href = 'inventory.html';
      } else {
        InventoryCommon.showAlert('loginErrorAlert', 'メールアドレスまたはパスワードが正しくありません。', 'error');
      }
    }
  });
});
