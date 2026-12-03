/**
 * SC-06 削除済み商品画面 JavaScript
 * - 論理削除された商品の一覧表示（管理番号・商品名・メーカー・カテゴリー・削除日時・操作）
 * - 複合検索・クリア
 * - 復元（削除前の在庫数を保持して通常一覧へ戻す）
 * - 完全削除（確認ダイアログに取り消せない旨を明記・管理番号は再利用しない）
 */
document.addEventListener('DOMContentLoaded', () => {
  let filterState = {
    productCode: '',
    maker: '',
    category: '',
    name: ''
  };

  const inputCode = document.getElementById('delProductCode');
  const selectMaker = document.getElementById('delMaker');
  const selectCategory = document.getElementById('delCategory');
  const inputName = document.getElementById('delProductName');
  const tbody = document.getElementById('deletedTableBody');

  function populateFilterOptions() {
    const deletedList = InventoryCommon.getDeletedProducts();
    const makers = [...new Set(deletedList.map(p => p.maker).filter(Boolean))];
    const categories = [...new Set(deletedList.map(p => p.category).filter(Boolean))];

    selectMaker.innerHTML = '<option value="">すべて</option>';
    makers.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      selectMaker.appendChild(opt);
    });

    selectCategory.innerHTML = '<option value="">すべて</option>';
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      selectCategory.appendChild(opt);
    });
  }

  function renderDeletedTable() {
    InventoryCommon.hideAlert('deletedAlert');
    const list = InventoryCommon.getDeletedProducts().filter(item => {
      if (filterState.productCode && !(item.product_code || '').toLowerCase().includes(filterState.productCode.toLowerCase())) {
        return false;
      }
      if (filterState.maker && item.maker !== filterState.maker) {
        return false;
      }
      if (filterState.category && item.category !== filterState.category) {
        return false;
      }
      if (filterState.name && !(item.name || '').toLowerCase().includes(filterState.name.toLowerCase())) {
        return false;
      }
      return true;
    });

    tbody.innerHTML = '';

    if (list.length === 0) {
      InventoryCommon.showAlert('deletedAlert', '該当するデータがありません。', 'error');
      return;
    }

    list.forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(item.control_number)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.maker || '')}</td>
        <td>${escapeHtml(item.category)}</td>
        <td>${escapeHtml(item.deleted_at)}</td>
        <td>
          <button type="button" class="btn-link restore-btn" data-id="${item.id}">復元</button> /
          <button type="button" class="btn-link-danger purge-btn" data-id="${item.id}">完全削除</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.restore-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        confirmRestore(id);
      });
    });

    tbody.querySelectorAll('.purge-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        confirmPermanentDelete(id);
      });
    });
  }

  function confirmRestore(id) {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    const deletedList = InventoryCommon.getDeletedProducts();
    const target = deletedList.find(p => p.id === id);
    if (!target) return;

    InventoryCommon.openConfirmModal({
      title: '商品の復元確認',
      message: '以下の商品を通常の在庫一覧に復元しますか？',
      details: [
        `管理番号：${target.control_number}`,
        `商品名：${target.name}`,
        `復元時在庫数：${target.stock}`
      ],
      confirmText: '復元する',
      onConfirm: () => {
        // 管理番号重複チェック
        const activeProducts = InventoryCommon.getProducts();
        if (activeProducts.some(p => p.control_number === target.control_number)) {
          InventoryCommon.showAlert('deletedAlert', `管理番号（${target.control_number}）が既存商品と重複しているため復元できません。`, 'error');
          return;
        }

        const { deleted_at, ...restoredItem } = target;
        activeProducts.push(restoredItem);
        InventoryCommon.saveProducts(activeProducts);

        const nextDeleted = deletedList.filter(p => p.id !== id);
        InventoryCommon.saveDeletedProducts(nextDeleted);

        InventoryCommon.addHistory({
          control_number: target.control_number,
          product_code: target.product_code,
          maker: target.maker,
          category: target.category,
          name: target.name,
          action: '復元',
          quantity: String(target.stock),
          before_val: '削除済み',
          after_val: '有効',
          detail: `削除済みから復元（在庫数：${target.stock}）`
        });

        populateFilterOptions();
        renderDeletedTable();
        InventoryCommon.showToast(`商品を復元しました（${target.control_number}）`);
      }
    });
  }

  function confirmPermanentDelete(id) {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    const deletedList = InventoryCommon.getDeletedProducts();
    const target = deletedList.find(p => p.id === id);
    if (!target) return;

    InventoryCommon.openConfirmModal({
      title: '商品の完全削除確認',
      message: '以下の商品を完全に削除しますか？',
      details: [
        `管理番号：${target.control_number}`,
        `商品名：${target.name}`
      ],
      dangerNote: '※この操作は取り消せません。元に戻すことはできません。',
      confirmText: '完全削除する',
      confirmClass: 'btn-danger-outline',
      onConfirm: () => {
        const nextDeleted = deletedList.filter(p => p.id !== id);
        InventoryCommon.saveDeletedProducts(nextDeleted);

        InventoryCommon.addHistory({
          control_number: target.control_number,
          product_code: target.product_code,
          maker: target.maker,
          category: target.category,
          name: target.name,
          action: '完全削除',
          quantity: '—',
          before_val: '削除済み',
          after_val: '完全削除',
          detail: '完全削除を実行（管理番号は再利用不可）'
        });

        populateFilterOptions();
        renderDeletedTable();
        InventoryCommon.showToast(`商品を完全削除しました（${target.control_number}）`);
      }
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  document.getElementById('deletedSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    filterState.productCode = inputCode.value.trim();
    filterState.maker = selectMaker.value;
    filterState.category = selectCategory.value;
    filterState.name = inputName.value.trim();
    renderDeletedTable();
  });

  document.getElementById('clearDeletedSearchBtn').addEventListener('click', () => {
    filterState = { productCode: '', maker: '', category: '', name: '' };
    inputCode.value = '';
    selectMaker.value = '';
    selectCategory.value = '';
    inputName.value = '';
    renderDeletedTable();
  });

  InventoryCommon.initLayout((role) => {
    if (role !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません（管理者専用画面です）', 'error');
    }
  });

  populateFilterOptions();
  renderDeletedTable();
});
