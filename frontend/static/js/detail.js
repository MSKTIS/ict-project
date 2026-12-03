/**
 * SC-04 商品詳細・編集・入出庫画面 JavaScript
 * - 商品情報の閲覧およびインライン編集モード切替（管理者のみ）
 * - 未保存編集内容がある場合のキャンセル／一覧戻る確認ダイアログ
 * - 商品論理削除（管理者のみ・確認モーダル付き）
 * - 入庫・出庫操作（初期値1、正の整数チェック、在庫不足エラー、確認モーダル）
 */
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const productId = Number(params.get('id')) || 1;
  let isEditMode = false;
  let initialEditSnapshot = '';

  function getTargetProduct() {
    const products = InventoryCommon.getProducts();
    return products.find(p => p.id === productId) || products[0];
  }

  function applyRolePermissions(role) {
    const adminEls = document.querySelectorAll('.admin-only-control');
    const stockBtnContainer = document.getElementById('stockOpButtons');
    adminEls.forEach(el => {
      el.style.display = role === 'admin' ? '' : 'none';
    });
    if (stockBtnContainer) {
      if (role === 'admin') {
        stockBtnContainer.classList.remove('single-btn');
      } else {
        stockBtnContainer.classList.add('single-btn');
      }
    }
    if (role !== 'admin' && isEditMode) {
      isEditMode = false;
      renderProductInfo();
    }
  }

  function renderProductInfo() {
    const product = getTargetProduct();
    if (!product) return;

    const viewTable = document.getElementById('productViewTable');
    const editForm = document.getElementById('productEditForm');
    const viewButtons = document.getElementById('detailViewButtons');
    const editButtons = document.getElementById('detailEditButtons');

    if (!isEditMode) {
      viewTable.style.display = 'table';
      editForm.style.display = 'none';
      viewButtons.style.display = 'flex';
      editButtons.style.display = 'none';

      document.getElementById('viewControlNumber').textContent = product.control_number;
      document.getElementById('viewMaker').textContent = product.maker || '—';
      document.getElementById('viewName').textContent = product.name;
      document.getElementById('viewProductCode').textContent = product.product_code || '—';
      document.getElementById('viewCategory').textContent = product.category;
      document.getElementById('viewUnitPrice').textContent = `${Number(product.unit_price).toLocaleString()}円`;
      document.getElementById('viewStock').textContent = String(product.stock);
      document.getElementById('viewWarningStock').textContent = String(product.warning_stock);
    } else {
      viewTable.style.display = 'none';
      editForm.style.display = 'block';
      viewButtons.style.display = 'none';
      editButtons.style.display = 'flex';

      document.getElementById('editControlNumber').value = product.control_number;
      document.getElementById('editMaker').value = product.maker || '';
      document.getElementById('editName').value = product.name;
      document.getElementById('editProductCode').value = product.product_code || '';
      document.getElementById('editCategory').value = product.category;
      document.getElementById('editUnitPrice').value = product.unit_price;
      document.getElementById('editStock').value = product.stock;
      document.getElementById('editWarningStock').value = product.warning_stock;

      initialEditSnapshot = getEditFormSnapshot();
    }
    applyRolePermissions(InventoryCommon.getRole());
  }

  function getEditFormSnapshot() {
    return JSON.stringify({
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
  document.getElementById('startEditBtn').addEventListener('click', () => {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    isEditMode = true;
    renderProductInfo();
  });

  // 編集キャンセル
  document.getElementById('cancelEditBtn').addEventListener('click', () => {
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

  // 編集保存
  document.getElementById('saveEditBtn').addEventListener('click', () => {
    const product = getTargetProduct();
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

    const oldPrice = product.unit_price;
    const products = InventoryCommon.getProducts();
    const idx = products.findIndex(p => p.id === product.id);
    if (idx !== -1) {
      products[idx] = {
        ...products[idx],
        maker,
        name,
        product_code: productCode,
        category,
        unit_price: parseInt(unitPriceRaw, 10),
        warning_stock: parseInt(warningRaw, 10)
      };
      InventoryCommon.saveProducts(products);

      InventoryCommon.addHistory({
        control_number: product.control_number,
        product_code: productCode,
        maker,
        category,
        name,
        action: '編集',
        quantity: '—',
        before_val: `${oldPrice}円`,
        after_val: `${unitPriceRaw}円`,
        detail: `商品情報を更新しました`
      });
    }

    isEditMode = false;
    renderProductInfo();
    InventoryCommon.showToast('商品情報を更新しました');
  });

  // 論理削除
  document.getElementById('deleteProductBtn').addEventListener('click', () => {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    const product = getTargetProduct();
    const listUrl = document.getElementById('backToListBtn').getAttribute('href');

    InventoryCommon.openConfirmModal({
      title: '商品削除の確認',
      message: '以下の商品を削除しますか？（削除済み商品画面から復元できます）',
      details: [
        `管理番号：${product.control_number}`,
        `商品名：${product.name}`
      ],
      confirmText: '削除する',
      confirmClass: 'btn-danger-outline',
      onConfirm: () => {
        const products = InventoryCommon.getProducts().filter(p => p.id !== product.id);
        InventoryCommon.saveProducts(products);

        const now = new Date();
        const deletedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const deletedList = InventoryCommon.getDeletedProducts();
        deletedList.unshift({ ...product, deleted_at: deletedAt });
        InventoryCommon.saveDeletedProducts(deletedList);

        InventoryCommon.addHistory({
          control_number: product.control_number,
          product_code: product.product_code,
          maker: product.maker,
          category: product.category,
          name: product.name,
          action: '削除',
          quantity: '—',
          before_val: '有効',
          after_val: '削除済み',
          detail: '論理削除を実行'
        });

        window.location.href = listUrl;
      }
    });
  });

  // 一覧に戻る（未保存確認）
  document.getElementById('backToListBtn').addEventListener('click', (e) => {
    if (hasUnsavedChanges()) {
      e.preventDefault();
      const href = e.currentTarget.getAttribute('href');
      InventoryCommon.openConfirmModal({
        title: 'ページ移動の確認',
        message: '未保存の編集内容があります。破棄して在庫一覧に戻りますか？',
        confirmText: '移動する',
        confirmClass: 'btn-danger-outline',
        onConfirm: () => {
          window.location.href = href;
        }
      });
    }
  });

  // 入庫・出庫処理
  function handleStockOperation(type) {
    InventoryCommon.hideAlert('stockOpErrorAlert');
    const qtyInput = document.getElementById('stockQuantityInput');
    const rawVal = qtyInput.value.trim();

    if (!/^[1-9]\d*$/.test(rawVal)) {
      InventoryCommon.showAlert('stockOpErrorAlert', '数量は1以上の整数で入力してください。', 'error');
      return;
    }

    const qty = parseInt(rawVal, 10);
    const product = getTargetProduct();
    const currentStock = Number(product.stock);

    if (type === '出庫' && qty > currentStock) {
      InventoryCommon.showAlert('stockOpErrorAlert', '在庫数が不足しています。', 'error');
      return;
    }

    const afterStock = type === '入庫' ? currentStock + qty : currentStock - qty;

    InventoryCommon.openConfirmModal({
      title: `${type}操作の確認`,
      message: `以下の内容で${type}を実行しますか？`,
      details: [
        `対象商品：${product.name}（${product.control_number}）`,
        `操作種別：${type}`,
        `数量：${qty}`,
        `処理後在庫：${currentStock} → ${afterStock}`
      ],
      confirmText: `${type}を実行`,
      onConfirm: () => {
        const products = InventoryCommon.getProducts();
        const idx = products.findIndex(p => p.id === product.id);
        if (idx !== -1) {
          products[idx].stock = afterStock;
          InventoryCommon.saveProducts(products);
        }

        InventoryCommon.addHistory({
          control_number: product.control_number,
          product_code: product.product_code,
          maker: product.maker,
          category: product.category,
          name: product.name,
          action: type,
          quantity: String(qty),
          before_val: String(currentStock),
          after_val: String(afterStock),
          detail: `在庫数：${currentStock} → ${afterStock}（${type} ${qty}）`
        });

        qtyInput.value = '1';
        renderProductInfo();
        InventoryCommon.showToast(`${type}処理を完了しました`);
      }
    });
  }

  document.getElementById('stockInBtn').addEventListener('click', () => {
    if (InventoryCommon.getRole() !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
      return;
    }
    handleStockOperation('入庫');
  });

  document.getElementById('stockOutBtn').addEventListener('click', () => {
    handleStockOperation('出庫');
  });

  InventoryCommon.initLayout((role) => {
    applyRolePermissions(role);
  });

  renderProductInfo();
});
