/**
 * SC-03 商品新規登録画面 JavaScript
 * - 管理番号の自動提案（ST-0101形式）および変更可
 * - 必須項目（商品名・カテゴリー・単価・在庫数）および数値バリデーション
 * - 登録成功時の通知「商品を登録しました（ST-0101）」およびフォーム初期化
 */
document.addEventListener('DOMContentLoaded', () => {
  InventoryCommon.initLayout((role) => {
    if (role !== 'admin') {
      InventoryCommon.showAlert('globalPermissionAlert', '権限がありません（管理者専用画面です）', 'error');
    }
  });

  const form = document.getElementById('registerProductForm');
  const controlNumberInput = document.getElementById('regControlNumber');
  const makerInput = document.getElementById('regMaker');
  const nameInput = document.getElementById('regProductName');
  const productCodeInput = document.getElementById('regProductCode');
  const categorySelect = document.getElementById('regCategory');
  const unitPriceInput = document.getElementById('regUnitPrice');
  const stockInput = document.getElementById('regStock');
  const warningStockInput = document.getElementById('regWarningStock');

  function resetFormWithSuggestedNumber() {
    form.reset();
    controlNumberInput.value = InventoryCommon.suggestNextControlNumber();
    warningStockInput.value = '5';
    clearAllErrors();
  }

  function clearAllErrors() {
    [
      ['regControlNumber', 'errControlNumber'],
      ['regMaker', 'errMaker'],
      ['regProductName', 'errProductName'],
      ['regProductCode', 'errProductCode'],
      ['regCategory', 'errCategory'],
      ['regUnitPrice', 'errUnitPrice'],
      ['regStock', 'errStock'],
      ['regWarningStock', 'errWarningStock']
    ].forEach(([inp, err]) => InventoryCommon.clearFieldError(inp, err));
  }

  function isNonNegativeInt(val) {
    return /^\d+$/.test(String(val).trim());
  }

  resetFormWithSuggestedNumber();

  document.getElementById('clearRegisterBtn').addEventListener('click', () => {
    resetFormWithSuggestedNumber();
  });

  form.addEventListener('submit', (e) => {
    // ※バックエンド連携時はFlask POST /products/new へ送信
    if (form.dataset.previewMode === 'true') {
      e.preventDefault();
      clearAllErrors();

      if (InventoryCommon.getRole() !== 'admin') {
        InventoryCommon.showAlert('globalPermissionAlert', '権限がありません', 'error');
        return;
      }

      const controlNumber = controlNumberInput.value.trim();
      const maker = makerInput.value.trim();
      const name = nameInput.value.trim();
      const productCode = productCodeInput.value.trim();
      const category = categorySelect.value.trim();
      const unitPriceRaw = unitPriceInput.value.trim();
      const stockRaw = stockInput.value.trim();
      const warningRaw = warningStockInput.value.trim() === '' ? '5' : warningStockInput.value.trim();

      let hasError = false;
      const allProducts = [...InventoryCommon.getProducts(), ...InventoryCommon.getDeletedProducts()];

      if (!controlNumber) {
        InventoryCommon.setFieldError('regControlNumber', 'errControlNumber', '管理番号を入力してください。');
        hasError = true;
      } else if (allProducts.some(p => p.control_number === controlNumber)) {
        InventoryCommon.setFieldError('regControlNumber', 'errControlNumber', 'この管理番号は既に使用されています。');
        hasError = true;
      }

      if (!name) {
        InventoryCommon.setFieldError('regProductName', 'errProductName', '商品名を入力してください。');
        hasError = true;
      }

      if (!category) {
        InventoryCommon.setFieldError('regCategory', 'errCategory', 'カテゴリーを選択してください。');
        hasError = true;
      }

      if (unitPriceRaw === '' || !isNonNegativeInt(unitPriceRaw)) {
        InventoryCommon.setFieldError('regUnitPrice', 'errUnitPrice', '単価は0以上の整数で入力してください。');
        hasError = true;
      }

      if (stockRaw === '' || !isNonNegativeInt(stockRaw)) {
        InventoryCommon.setFieldError('regStock', 'errStock', '在庫数は0以上の整数で入力してください。');
        hasError = true;
      }

      if (!isNonNegativeInt(warningRaw)) {
        InventoryCommon.setFieldError('regWarningStock', 'errWarningStock', '警告数量は0以上の整数で入力してください。');
        hasError = true;
      }

      if (hasError) return;

      const products = InventoryCommon.getProducts();
      const newProduct = {
        id: Date.now(),
        control_number: controlNumber,
        maker,
        name,
        product_code: productCode,
        category,
        unit_price: parseInt(unitPriceRaw, 10),
        stock: parseInt(stockRaw, 10),
        warning_stock: parseInt(warningRaw, 10)
      };

      products.push(newProduct);
      InventoryCommon.saveProducts(products);

      InventoryCommon.addHistory({
        control_number: newProduct.control_number,
        product_code: newProduct.product_code,
        maker: newProduct.maker,
        category: newProduct.category,
        name: newProduct.name,
        action: '商品登録',
        quantity: String(newProduct.stock),
        before_val: '—',
        after_val: String(newProduct.stock),
        detail: `新規登録（初期在庫：${newProduct.stock}）`
      });

      InventoryCommon.showToast(`商品を登録しました（${newProduct.control_number}）`);
      resetFormWithSuggestedNumber();
    }
  });
});
