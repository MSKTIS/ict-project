/**
 * 備品管理システム 共通JavaScript
 * - サンプル初期データ管理（localStorage利用：バックエンド接続前の画面動作確認用）
 * - 管理者 / 一般ユーザーの権限状態管理およびUI制御
 * - 共通サイドメニューの権限制御（権限外メニューは遷移せず通知表示）
 * - 確認モーダル、通知トースト、バリデーション補助
 */

const InventoryCommon = (() => {
  const STORAGE_KEYS = {
    ROLE: 'inv_current_role',
    USER_NAME: 'inv_current_username',
    PRODUCTS: 'inv_products_data',
    DELETED_PRODUCTS: 'inv_deleted_products_data',
    HISTORY: 'inv_history_data',
    USERS: 'inv_users_data',
    SEARCH_STATE: 'inv_sc02_search_state'
  };

  // サンプルデータ初期化（※バックエンド連携時はFlask API / DBからの取得に置き換え）
  function initSampleData() {
    if (!localStorage.getItem(STORAGE_KEYS.ROLE)) {
      localStorage.setItem(STORAGE_KEYS.ROLE, 'admin');
      localStorage.setItem(STORAGE_KEYS.USER_NAME, 'admin');
    }

    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      const initialProducts = [
        { id: 1, control_number: 'ST-0001', maker: 'A社', name: 'ボールペン', product_code: 'BP-001', category: '文房具', unit_price: 120, stock: 120, warning_stock: 5 },
        { id: 2, control_number: 'ST-0002', maker: 'B社', name: 'ノート', product_code: 'NT-004', category: '文房具', unit_price: 150, stock: 32, warning_stock: 5 },
        { id: 3, control_number: 'ST-0003', maker: 'A社', name: '付箋', product_code: 'FT-015', category: '文房具', unit_price: 100, stock: 3, warning_stock: 5 },
        { id: 4, control_number: 'ST-0004', maker: 'C社', name: 'コピー用紙 A4', product_code: 'CP-100', category: '事務用品', unit_price: 450, stock: 0, warning_stock: 5 },
        { id: 5, control_number: 'ST-0005', maker: 'B社', name: 'USBメモリ 32GB', product_code: 'US-032', category: 'PC周辺機器', unit_price: 980, stock: 8, warning_stock: 5 }
      ];
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(initialProducts));
    }

    if (!localStorage.getItem(STORAGE_KEYS.DELETED_PRODUCTS)) {
      const initialDeleted = [
        { id: 101, control_number: 'ST-0011', maker: 'C社', name: 'クリアファイル', product_code: 'CF-010', category: '事務用品', unit_price: 80, stock: 15, warning_stock: 5, deleted_at: '2026/11/17 09:30' },
        { id: 102, control_number: 'ST-0021', maker: 'B社', name: 'ファイル', product_code: 'FL-022', category: '事務用品', unit_price: 220, stock: 4, warning_stock: 5, deleted_at: '2026/11/16 15:20' }
      ];
      localStorage.setItem(STORAGE_KEYS.DELETED_PRODUCTS, JSON.stringify(initialDeleted));
    }

    if (!localStorage.getItem(STORAGE_KEYS.HISTORY)) {
      const initialHistory = [
        { id: 1, datetime: '2026/11/18 14:20', control_number: 'ST-0001', product_code: 'BP-001', maker: 'A社', category: '文房具', name: 'ボールペン', action: '出庫', quantity: '10', before_val: '120', after_val: '110', actor: 'user01', detail: '在庫数：120 → 110（出庫 10）' },
        { id: 2, datetime: '2026/11/18 11:05', control_number: 'ST-0002', product_code: 'NT-004', maker: 'B社', category: '文房具', name: 'ノート', action: '入庫', quantity: '20', before_val: '12', after_val: '32', actor: 'admin', detail: '在庫数：12 → 32（入庫 20）' },
        { id: 3, datetime: '2026/11/17 16:40', control_number: 'ST-0010', product_code: 'FT-015', maker: 'A社', category: '文房具', name: '付箋', action: '出庫', quantity: '3', before_val: '11', after_val: '8', actor: 'user02', detail: '在庫数：11 → 8（出庫 3）' },
        { id: 4, datetime: '2026/11/17 10:15', control_number: 'ST-0001', product_code: 'BP-001', maker: 'A社', category: '文房具', name: 'ボールペン', action: '編集', quantity: '—', before_val: '120円', after_val: '130円', actor: 'admin', detail: '単価：120円 → 130円' },
        { id: 5, datetime: '2026/11/17 09:30', control_number: 'ST-0011', product_code: 'CF-010', maker: 'C社', category: '事務用品', name: 'クリアファイル', action: '削除', quantity: '—', before_val: '有効', after_val: '削除済み', actor: 'admin', detail: '論理削除を実行' }
      ];
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(initialHistory));
    }

    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      const initialUsers = [
        { id: 1, name: 'admin', email: 'admin@example.com', role: 'admin', active: true },
        { id: 2, name: 'user01', email: 'user01@example.com', role: 'user', active: true }
      ];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(initialUsers));
    }
  }

  function getRole() {
    return localStorage.getItem(STORAGE_KEYS.ROLE) || 'admin';
  }

  function getUserName() {
    return localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'admin';
  }

  function setRoleAndUser(role, userName) {
    localStorage.setItem(STORAGE_KEYS.ROLE, role);
    localStorage.setItem(STORAGE_KEYS.USER_NAME, userName);
  }

  function getProducts() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
  }

  function saveProducts(list) {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(list));
  }

  function getDeletedProducts() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.DELETED_PRODUCTS) || '[]');
  }

  function saveDeletedProducts(list) {
    localStorage.setItem(STORAGE_KEYS.DELETED_PRODUCTS, JSON.stringify(list));
  }

  function getHistory() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
  }

  function addHistory(entry) {
    const list = getHistory();
    const now = new Date();
    const formatted = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    list.unshift({
      id: Date.now(),
      datetime: formatted,
      actor: getUserName(),
      ...entry
    });
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(list));
  }

  function getUsers() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
  }

  function saveUsers(list) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(list));
  }

  // 次の管理番号を自動提案（ST-0101形式など既存最大値+1）
  function suggestNextControlNumber() {
    const all = [...getProducts(), ...getDeletedProducts()];
    let maxNum = 100;
    all.forEach(item => {
      const match = /^ST-(\d+)$/.exec(item.control_number || '');
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return 'ST-' + String(maxNum + 1).padStart(4, '0');
  }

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

  // ヘッダーユーザー表示と共通サイドメニューの権限制御初期化
  function initLayout(onRoleChangedCallback) {
    initSampleData();

    const role = getRole();
    const userName = getUserName();
    const userDisplay = document.getElementById('headerUserDisplay');
    if (userDisplay) {
      const roleLabel = role === 'admin' ? '管理者' : '一般ユーザー';
      userDisplay.textContent = `${roleLabel}（${userName}）`;
    }

    // プレビュー用権限切替セレクトボックスの同期
    const roleSwitcher = document.getElementById('previewRoleSwitcher');
    if (roleSwitcher) {
      roleSwitcher.value = role;
      roleSwitcher.addEventListener('change', (e) => {
        const nextRole = e.target.value;
        const nextName = nextRole === 'admin' ? 'admin' : 'user01';
        setRoleAndUser(nextRole, nextName);
        if (userDisplay) {
          const roleLabel = nextRole === 'admin' ? '管理者' : '一般ユーザー';
          userDisplay.textContent = `${roleLabel}（${nextName}）`;
        }
        hideAlert('globalPermissionAlert');
        if (typeof onRoleChangedCallback === 'function') {
          onRoleChangedCallback(nextRole);
        }
      });
    }

    // サイドメニュークリック時の権限制御
    // ※一般ユーザーが管理者専用メニューを押した場合は遷移せず「権限がありません」を表示
    const navLinks = document.querySelectorAll('.sidebar-nav a[data-admin-only="true"]');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        if (getRole() !== 'admin') {
          e.preventDefault();
          showAlert('globalPermissionAlert', '権限がありません', 'error');
        }
      });
    });

    // ログアウト確認
    const logoutLink = document.getElementById('sidebarLogoutLink');
    if (logoutLink) {
      logoutLink.addEventListener('click', (e) => {
        e.preventDefault();
        const targetHref = logoutLink.getAttribute('href');
        openConfirmModal({
          title: 'ログアウト確認',
          message: 'ログアウトしますか？',
          confirmText: 'ログアウト',
          onConfirm: () => {
            window.location.href = targetHref;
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

  return {
    STORAGE_KEYS,
    initSampleData,
    getRole,
    getUserName,
    setRoleAndUser,
    getProducts,
    saveProducts,
    getDeletedProducts,
    saveDeletedProducts,
    getHistory,
    addHistory,
    getUsers,
    saveUsers,
    suggestNextControlNumber,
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
