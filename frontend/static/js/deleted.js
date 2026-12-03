/**
 * 削除済み商品画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', async () => {
  let deletedProductsList = [];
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

  // 1. Flask (/api/stationery/deleted) から削除済み一覧を取得
  async function loadDeletedProducts() {
    try {
      const res = await fetch('/api/stationery/deleted');
      if (!res.ok) throw new Error('削除済み商品の取得に失敗しました。再読み込みしてください。');
      deletedProductsList = await res.json();
      populateFilterOptions();
      renderDeletedTable();
    } catch (err) {
      InventoryCommon.showAlert('deletedAlert', err.message, 'error');
    }
  }

  function populateFilterOptions() {
    const makers = [...new Set(deletedProductsList.map(p => p.maker_name).filter(Boolean))];
    const categories = [...new Set(deletedProductsList.map(p => p.category).filter(Boolean))];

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
    const list = deletedProductsList.filter(item => {
      if (filterState.productCode && !(item.product_code || '').toLowerCase().includes(filterState.productCode.toLowerCase())) {
        return false;
      }
      if (filterState.maker && item.maker_name !== filterState.maker) {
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
        <td>${escapeHtml(item.management_code)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.maker_name || '')}</td>
        <td>${escapeHtml(item.category || '')}</td>
        <td>${escapeHtml(item.deleted_at || '')}</td>
        <td>
          <button type="button" class="btn-link restore-btn" data-id="${item.id}">復元</button> /
          <button type="button" class="btn-link-danger purge-btn" data-id="${item.id}">完全削除</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.restore-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmRestore(Number(btn.dataset.id));
      });
    });

    tbody.querySelectorAll('.purge-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmPermanentDelete(Number(btn.dataset.id));
      });
    });
  }

  // 2. 復元処理 (POST /api/stationery/<id>/restore)
  function confirmRestore(id) {
    const target = deletedProductsList.find(p => p.id === id);
    if (!target) return;

    InventoryCommon.openConfirmModal({
      title: '商品の復元確認',
      message: '以下の商品を通常の在庫一覧に復元しますか？',
      details: [
        `管理番号：${target.management_code}`,
        `商品名：${target.name}`,
        `復元時在庫数：${target.stock}`
      ],
      confirmText: '復元する',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/stationery/${id}/restore`, {
            method: 'POST'
          });
          const data = await res.json();

          if (!res.ok) {
            InventoryCommon.showAlert('deletedAlert', data.message || '復元できませんでした。', 'error');
            return;
          }

          await loadDeletedProducts();
          InventoryCommon.showToast(data.message || `商品を復元しました（${target.management_code}）`);
        } catch (err) {
          InventoryCommon.showAlert('deletedAlert', '通信エラーが発生しました', 'error');
        }
      }
    });
  }

  // 3. 完全削除処理 (DELETE /api/stationery/<id>/purge)
  function confirmPermanentDelete(id) {
    const target = deletedProductsList.find(p => p.id === id);
    if (!target) return;

    InventoryCommon.openConfirmModal({
      title: '商品の完全削除確認',
      message: '以下の商品を完全に削除しますか？',
      details: [
        `管理番号：${target.management_code}`,
        `商品名：${target.name}`
      ],
      dangerNote: '※この操作は取り消せません。元に戻すことはできません。',
      confirmText: '完全削除する',
      confirmClass: 'btn-danger-outline',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/stationery/${id}/purge`, {
            method: 'DELETE'
          });
          const data = await res.json();

          if (!res.ok) {
            InventoryCommon.showAlert('deletedAlert', data.message || '完全削除に失敗しました。', 'error');
            return;
          }

          await loadDeletedProducts();
          InventoryCommon.showToast(data.message || `商品を完全削除しました（${target.management_code}）`);
        } catch (err) {
          InventoryCommon.showAlert('deletedAlert', '通信エラーが発生しました', 'error');
        }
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

  await loadDeletedProducts();
});
