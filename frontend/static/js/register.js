/**
 * SC-03 商品新規登録画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerProductForm');
  const controlNumberInput = document.getElementById('regControlNumber');
  const makerInput = document.getElementById('regMaker');
  const nameInput = document.getElementById('regProductName');
  const productCodeInput = document.getElementById('regProductCode');
  const categorySelect = document.getElementById('regCategory');
  const unitPriceInput = document.getElementById('regUnitPrice');
  const stockInput = document.getElementById('regStock');
  const warningStockInput = document.getElementById('regWarningStock');

  // 初回ロード時にFlaskから渡された提案番号を保持しておく
  let currentSuggestedCode = controlNumberInput.value.trim() || 'ST-0101';

  function resetFormWithSuggestedNumber(nextCode = currentSuggestedCode) {
    form.reset();
    currentSuggestedCode = nextCode;
    controlNumberInput.value = currentSuggestedCode;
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

  // 初期表示時のセット（テンプレートの value を消さないように維持）
  if (!warningStockInput.value) warningStockInput.value = '5';

  // クリアボタン
  document.getElementById('clearRegisterBtn').addEventListener('click', () => {
    if (confirm('入力内容をクリアしますか？')) {
      resetFormWithSuggestedNumber(currentSuggestedCode);
    }
  });

  // 登録送信処理 (POST /api/stationery)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAllErrors();

    const controlNumber = controlNumberInput.value.trim();
    const maker = makerInput.value.trim();
    const name = nameInput.value.trim();
    const productCode = productCodeInput.value.trim();
    const category = categorySelect.value.trim();
    const unitPriceRaw = unitPriceInput.value.trim();
    const stockRaw = stockInput.value.trim();
    const warningRaw = warningStockInput.value.trim() === '' ? '5' : warningStockInput.value.trim();

    let hasError = false;

    if (!controlNumber) {
      InventoryCommon.setFieldError('regControlNumber', 'errControlNumber', '管理番号を入力してください。');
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

    try {
      const res = await fetch('/api/stationery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          management_code: controlNumber,
          maker_name: maker,
          name: name,
          product_code: productCode,
          category: category,
          price: parseInt(unitPriceRaw, 10),
          stock: parseInt(stockRaw, 10),
          warning_stock: parseInt(warningRaw, 10)
        })
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          // 管理番号・商品重複エラー
          InventoryCommon.setFieldError('regControlNumber', 'errControlNumber', data.message);
        } else {
          InventoryCommon.showAlert('globalPermissionAlert', data.message || '登録に失敗しました', 'error');
        }
        return;
      }

      // 成功時：通知表示＆次の管理番号でフォーム初期化
      InventoryCommon.showToast(data.message || `商品を登録しました（${controlNumber}）`);
      resetFormWithSuggestedNumber(data.next_code);
    } catch (err) {
      InventoryCommon.showAlert('globalPermissionAlert', '通信エラーが発生しました。時間をおいて再度お試しください。', 'error');
    }
  });
});
