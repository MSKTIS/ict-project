/**
 * SC-01 ログイン画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', () => {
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

  // ログインフォーム送信 (POST /api/login)
  form.addEventListener('submit', async (e) => {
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

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // 認証失敗または無効化アカウント（設計書 SC-01B）
        InventoryCommon.showAlert(
          'loginErrorAlert',
          data.message || 'メールアドレスまたはパスワードが正しくありません。',
          'error'
        );
        return;
      }

      // ログイン成功時は在庫一覧 (SC-02) へ遷移
      window.location.href = '/inventory';
    } catch (err) {
      InventoryCommon.showAlert(
        'loginErrorAlert',
        '通信エラーが発生しました。時間をおいて再度お試しください。',
        'error'
      );
    }
  });
});
