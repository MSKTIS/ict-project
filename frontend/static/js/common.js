/**
 * 備品管理システム 共通JavaScript (Flask + MySQL 連携版)
 * - 確認モーダル、通知トースト、バリデーション補助
 * - ログアウトAPI連携およびサイドメニュー権限制御
 */

const InventoryCommon = (() => {
  const STORAGE_KEYS = {
    SEARCH_STATE: 'inv_sc02_search_state'
  };

  // 成功通知トースト表示（画面上部に短時間表示）
  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById('globalToast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  // ページ内アラート表示（処理エラー・権限エラーなど）
  function showAlert(elementId, message, type = 'error') {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.className = `alert-box alert-${type} show`;
  }

  function hideAlert(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.classList.remove('show');
    el.textContent = '';
  }

  // 入力フィールドエラー表示・解除
  function setFieldError(inputId, errorId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (input) input.classList.add('is-invalid');
    if (err) {
      err.textContent = message;
      err.classList.add('show');
    }
  }

  function clearFieldError(inputId, errorId) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (input) input.classList.remove('is-invalid');
    if (err) {
      err.textContent = '';
      err.classList.remove('show');
    }
  }

  // 確認モーダル制御
  function openConfirmModal({ title, message, details = [], dangerNote = '', confirmText = '実行', confirmClass = 'btn-primary', onConfirm }) {
    const backdrop = document.getElementById('commonConfirmModal');
    if (!backdrop) return;

    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;

    const listEl = document.getElementById('confirmModalDetails');
    listEl.innerHTML = '';
    if (details.length > 0) {
      listEl.style.display = 'block';
      details.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item;
        listEl.appendChild(li);
      });
    } else {
      listEl.style.display = 'none';
    }

    const noteEl = document.getElementById('confirmModalDangerNote');
    if (dangerNote) {
      noteEl.textContent = dangerNote;
      noteEl.style.display = 'block';
    } else {
      noteEl.style.display = 'none';
    }

    const okBtn = document.getElementById('confirmModalOkBtn');
    okBtn.textContent = confirmText;
    okBtn.className = `btn ${confirmClass}`;

    // 既存イベントをリセットして再バインド
    const newOkBtn = okBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(newOkBtn, okBtn);
    newOkBtn.addEventListener('click', () => {
      closeConfirmModal();
      if (typeof onConfirm === 'function') onConfirm();
    });

    backdrop.classList.add('show');
  }

  function closeConfirmModal() {
    const backdrop = document.getElementById('commonConfirmModal');
    if (backdrop) backdrop.classList.remove('show');
  }

  // 共通レイアウト（ログアウト・モーダル閉じるボタン・権限ガード）初期化
  function initLayout() {
    // 管理者専用メニューを一般ユーザーがクリックした際のガード
    // （base.html側で body に data-is-admin="{{ 'true' if user.is_administrator else 'false' }}" 等がある場合に有効）
    const isAdminAttr = document.body.dataset.isAdmin;
    const navLinks = document.querySelectorAll('.sidebar-nav a[data-admin-only="true"]');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        if (isAdminAttr === 'false') {
          e.preventDefault();
          showAlert('globalPermissionAlert', '権限がありません', 'error');
        }
      });
    });

    // ログアウト確認 (POST /api/logout でセッション破棄)
    const logoutLink = document.getElementById('sidebarLogoutLink');
    if (logoutLink) {
      logoutLink.addEventListener('click', (e) => {
        e.preventDefault();
        openConfirmModal({
          title: 'ログアウト確認',
          message: 'ログアウトしますか？',
          confirmText: 'ログアウト',
          onConfirm: async () => {
            try {
              await fetch('/api/logout', { method: 'POST' });
            } finally {
              sessionStorage.removeItem(STORAGE_KEYS.SEARCH_STATE);
              window.location.href = '/login';
            }
          }
        });
      });
    }

    // 確認モーダルの閉じるボタン
    const cancelBtn = document.getElementById('confirmModalCancelBtn');
    const closeBtn = document.getElementById('confirmModalCloseBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeConfirmModal);
    if (closeBtn) closeBtn.addEventListener('click', closeConfirmModal);
  }

  // ページ読み込み時に自動初期化
  document.addEventListener('DOMContentLoaded', initLayout);

  return {
    STORAGE_KEYS,
    showToast,
    showAlert,
    hideAlert,
    setFieldError,
    clearFieldError,
    openConfirmModal,
    closeConfirmModal,
    initLayout
  };
})();
