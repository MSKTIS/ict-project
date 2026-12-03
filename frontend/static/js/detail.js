/**
 * SC-04 商品詳細・編集・入出庫画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', async () => {
  // URLパス (/stationery/12) またはクエリ (?id=12) から商品IDを取得
  const params = new URLSearchParams(window.location.search);
  const pathMatch = window.location.pathname.match(/\/stationery\/(\d+)/);
  const productId = pathMatch ? Number(pathMatch[1]) : Number(params.get('id'));

  let currentProduct = null;
  let isEditMode = false;
  let initialEditSnapshot = '';

  // 1. Flaskから商品詳細を1件取得 (GET /api/stationery/<id>)
  async function loadProductDetail() {
    if (!productId) {
      InventoryCommon.showAlert('globalPermissionAlert', '商品IDが指定されていません。', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/stationery/${productId}`);
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || '商品情報の取得に失敗しました');
      }
      currentProduct = await res.json();
      renderProductInfo();
    } catch (err) {
      InventoryCommon.showAlert('globalPermissionAlert', err.message, 'error');
    }
  }

  function renderProductInfo() {
    if (!currentProduct) return;

    const viewTable = document.getElementById('productViewTable');
    const editForm = document.getElementById('productEditForm');
    const viewButtons = document.getElementById('detailViewButtons');
    const editButtons = document.getElementById('detailEditButtons');

    if (!isEditMode) {
      viewTable.style.display = 'table';
      editForm.style.display = 'none';
      viewButtons.style.display = 'flex';
      editButtons.style.display = 'none';

      document.getElementById('viewControlNumber').textContent = currentProduct.management_code;
      document.getElementById('viewMaker').textContent = currentProduct.maker_name || '—';
      document.getElementById('viewName').textContent = currentProduct.name;
      document.getElementById('viewProductCode').textContent = currentProduct.product_code || '—';
      document.getElementById('viewCategory').textContent = currentProduct.category || '—';
      document.getElementById('viewUnitPrice').textContent = `${Number(currentProduct.price).toLocaleString()}円`;
      document.getElementById('viewStock').textContent = String(currentProduct.stock);
      document.getElementById('viewWarningStock').textContent = String(currentProduct.warning_stock ?? 5);
    } else {
      viewTable.style.display = 'none';
      editForm.style.display = 'block';
      viewButtons.style.display = 'none';
      editButtons.style.display = 'flex';

      document.getElementById('editControlNumber').value = currentProduct.management_code;
      document.getElementById('editMaker').value = currentProduct.maker_name || '';
      document.getElementById('editName').value = currentProduct.name;
      document.getElementById('editProductCode').value = currentProduct.product_code || '';
      document.getElementById('editCategory').value = currentProduct.category || '';
      document.getElementById('editUnitPrice').value = currentProduct.price;
      document.getElementById('editStock').value = currentProduct.stock;
      document.getElementById('editWarningStock').value = currentProduct.warning_stock ?? 5;

      initialEditSnapshot = getEditFormSnapshot();
    }
  }

  function getEditFormSnapshot() {
    return JSON.stringify({
      management_code: document.getElementById('editControlNumber').value,
      maker: document.getElementById('editMaker').value,
      name: document.getElementById('editName').value,
      product_code: document.getElementById('editProductCode').value,
      category: document.getElementById('editCategory').value,
      unit_price: document.getElementById('editUnitPrice').value,
      warning_stock: document.getElementById('editWarningStock').value
    });
  }

  function hasUnsavedChanges() {
    return isEditMode && getEditFormSnapshot() !== initialEditSnapshot;
  }

  // 編集開始
  const startEditBtn = document.getElementById('startEditBtn');
  if (startEditBtn) {
    startEditBtn.addEventListener('click', () => {
      isEditMode = true;
      renderProductInfo();
    });
  }

  // 編集キャンセル
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      if (hasUnsavedChanges()) {
        InventoryCommon.openConfirmModal({
          title: '編集キャンセル確認',
          message: '未保存の編集内容があります。破棄して詳細表示に戻りますか？',
          confirmText: '破棄する',
          confirmClass: 'btn-danger-outline',
          onConfirm: () => {
            isEditMode = false;
            renderProductInfo();
          }
        });
      } else {
        isEditMode = false;
        renderProductInfo();
      }
    });
  }

  // 2. 編集保存 (PUT /api/stationery/<id>)
  const saveEditBtn = document.getElementById('saveEditBtn');
  if (saveEditBtn) {
    saveEditBtn.addEventListener('click', async () => {
      const managementCode = document.getElementById('editControlNumber').value.trim();
      const maker = document.getElementById('editMaker').value.trim();
      const name = document.getElementById('editName').value.trim();
      const productCode = document.getElementById('editProductCode').value.trim();
      const category = document.getElementById('editCategory').value.trim();
      const unitPriceRaw = document.getElementById('editUnitPrice').value.trim();
      const warningRaw = document.getElementById('editWarningStock').value.trim();

      InventoryCommon.clearFieldError('editName', 'errEditName');
      InventoryCommon.clearFieldError('editCategory', 'errEditCategory');
      InventoryCommon.clearFieldError('editUnitPrice', 'errEditUnitPrice');
      InventoryCommon.clearFieldError('editWarningStock', 'errEditWarningStock');

      let hasError = false;
      if (!name) {
        InventoryCommon.setFieldError('editName', 'errEditName', '商品名を入力してください。');
        hasError = true;
      }
      if (!category) {
        InventoryCommon.setFieldError('editCategory', 'errEditCategory', 'カテゴリーを選択してください。');
        hasError = true;
      }
      if (!/^\d+$/.test(unitPriceRaw)) {
        InventoryCommon.setFieldError('editUnitPrice', 'errEditUnitPrice', '単価は0以上の整数で入力してください。');
        hasError = true;
      }
      if (!/^\d+$/.test(warningRaw)) {
        InventoryCommon.setFieldError('editWarningStock', 'errEditWarningStock', '警告数量は0以上の整数で入力してください。');
        hasError = true;
      }
      if (hasError) return;

      try {
        const res = await fetch(`/api/stationery/${productId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            management_code: managementCode || currentProduct.management_code,
            maker_name: maker,
            name: name,
            product_code: productCode,
            category: category,
            price: parseInt(unitPriceRaw, 10),
            warning_stock: parseInt(warningRaw, 10)
          })
        });
        const data = await res.json();

        if (!res.ok) {
          InventoryCommon.showAlert('globalPermissionAlert', data.message || '更新に失敗しました', 'error');
          return;
        }

        isEditMode = false;
        await loadProductDetail();
        InventoryCommon.showToast(data.message || '商品情報を更新しました');
      } catch (err) {
        InventoryCommon.showAlert('globalPermissionAlert', '通信エラーが発生しました', 'error');
      }
    });
  }

  // 3. 論理削除 (DELETE /api/stationery/<id>)
  const deleteProductBtn = document.getElementById('deleteProductBtn');
  if (deleteProductBtn) {
    deleteProductBtn.addEventListener('click', () => {
      if (!currentProduct) return;

      InventoryCommon.openConfirmModal({
        title: '商品削除の確認',
        message: '以下の商品を削除しますか？（削除済み商品画面から復元できます）',
        details: [
          `管理番号：${currentProduct.management_code}`,
          `商品名：${currentProduct.name}`
        ],
        confirmText: '削除する',
        confirmClass: 'btn-danger-outline',
        onConfirm: async () => {
          try {
            const res = await fetch(`/api/stationery/${productId}`, {
              method: 'DELETE'
            });
            const data = await res.json();
            if (!res.ok) {
              InventoryCommon.showAlert('globalPermissionAlert', data.message || '削除に失敗しました', 'error');
              return;
            }
            window.location.href = '/inventory';
          } catch (err) {
            InventoryCommon.showAlert('globalPermissionAlert', '通信エラーが発生しました', 'error');
          }
        }
      });
    });
  }

  // 一覧に戻る（未保存確認）
  const backToListBtn = document.getElementById('backToListBtn');
  if (backToListBtn) {
    backToListBtn.addEventListener('click', (e) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        InventoryCommon.openConfirmModal({
          title: 'ページ移動の確認',
          message: '未保存の編集内容があります。破棄して在庫一覧に戻りますか？',
          confirmText: '移動する',
          confirmClass: 'btn-danger-outline',
          onConfirm: () => {
            window.location.href = '/inventory';
          }
        });
      }
    });
  }

  // 4. 入庫・出庫処理 (POST /api/stationery/<id>/stock)
  function handleStockOperation(type) {
    if (!currentProduct) return;
    InventoryCommon.hideAlert('stockOpErrorAlert');
    const qtyInput = document.getElementById('stockQuantityInput');
    const rawVal = qtyInput.value.trim();

    if (!/^[1-9]\d*$/.test(rawVal)) {
      InventoryCommon.showAlert('stockOpErrorAlert', '数量は1以上の整数で入力してください。', 'error');
      return;
    }

    const qty = parseInt(rawVal, 10);
    const currentStock = Number(currentProduct.stock);

    if (type === '出庫' && qty > currentStock) {
      InventoryCommon.showAlert('stockOpErrorAlert', '在庫数が不足しています。', 'error');
      return;
    }

    const afterStock = type === '入庫' ? currentStock + qty : currentStock - qty;

    InventoryCommon.openConfirmModal({
      title: `${type}操作の確認`,
      message: `以下の内容で${type}を実行しますか？`,
      details: [
        `対象商品：${currentProduct.name}（${currentProduct.management_code}）`,
        `操作種別：${type}`,
        `数量：${qty}`,
        `処理後在庫：${currentStock} → ${afterStock}`
      ],
      confirmText: `${type}を実行`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/stationery/${productId}/stock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              operation: type,
              quantity: qty
            })
          });
          const data = await res.json();

          if (!res.ok) {
            InventoryCommon.showAlert('stockOpErrorAlert', data.message || '処理に失敗しました', 'error');
            return;
          }

          qtyInput.value = '1';
          await loadProductDetail();
          InventoryCommon.showToast(data.message || `${type}処理を完了しました`);
        } catch (err) {
          InventoryCommon.showAlert('stockOpErrorAlert', '通信エラーが発生しました', 'error');
        }
      }
    });
  }

  const stockInBtn = document.getElementById('stockInBtn');
  if (stockInBtn) {
    stockInBtn.addEventListener('click', () => handleStockOperation('入庫'));
  }

  const stockOutBtn = document.getElementById('stockOutBtn');
  if (stockOutBtn) {
    stockOutBtn.addEventListener('click', () => handleStockOperation('出庫'));
  }

  await loadProductDetail();
});
