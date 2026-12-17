/**
 * SC-02 在庫一覧画面 JavaScript (Flask + MySQL 連携版)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const STORAGE_KEY = 'inventory_search_state';
  let allProducts = [];

  let state = {
    productCode: '',
    maker: '',
    category: '',
    name: '',
    outOfStockOnly: false,
    lowStockOnly: false,
    sortKey: 'management_code',
    sortOrder: 'asc',
    perPage: 20,
    currentPage: 1
  };

  // 保存された検索・ページ状態の復元
  const savedState = sessionStorage.getItem(STORAGE_KEY);
  if (savedState) {
    try {
      state = { ...state, ...JSON.parse(savedState) };
      // 旧キー名が残っていた場合の互換補正
      if (state.sortKey === 'control_number') state.sortKey = 'management_code';
      if (state.sortKey === 'maker') state.sortKey = 'maker_name';
      if (state.sortKey === 'unit_price') state.sortKey = 'price';
    } catch (_) {}
  }

  const inputCode = document.getElementById('searchProductCode');
  const selectMaker = document.getElementById('searchMaker');
  const selectCategory = document.getElementById('searchCategory');
  const inputName = document.getElementById('searchProductName');
  const checkOutOnly = document.getElementById('searchOutOfStockOnly');
  const checkLowOnly = document.getElementById('searchLowStockOnly');
  const selectPerPage = document.getElementById('perPageSelect');
  const tbody = document.getElementById('inventoryTableBody');
  const resultCountEl = document.getElementById('searchResultCount');
  const paginationEl = document.getElementById('inventoryPagination');

  // HTML側の data-sort 属性とDBカラム名のマッピング
  function normalizeSortKey(key) {
    const map = {
      control_number: 'management_code',
      maker: 'maker_name',
      unit_price: 'price'
    };
    return map[key] || key;
  }

  // 1. Flask (/api/stationery) から商品一覧を取得
  async function loadProductsFromApi() {
    try {
      const res = await fetch('/api/stationery');
      if (!res.ok) throw new Error('検索結果を取得できませんでした。時間をおいて再度お試しください。');
      allProducts = await res.json();
      populateFilterOptions();
      syncInputsFromState();
      renderTable();
    } catch (err) {
      InventoryCommon.showAlert('inventoryAlert', err.message, 'error');
    }
  }

  function populateFilterOptions() {
    const makers = [...new Set(allProducts.map(p => p.maker_name).filter(Boolean))];
    const categories = [...new Set(allProducts.map(p => p.category).filter(Boolean))];

    selectMaker.innerHTML = '<option value="">すべてのメーカー</option>';
    makers.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      selectMaker.appendChild(opt);
    });

    selectCategory.innerHTML = '<option value="">すべてのカテゴリー</option>';
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      selectCategory.appendChild(opt);
    });
  }

  function syncInputsFromState() {
    inputCode.value = state.productCode;
    selectMaker.value = state.maker;
    selectCategory.value = state.category;
    inputName.value = state.name;
    checkOutOnly.checked = state.outOfStockOnly;
    checkLowOnly.checked = state.lowStockOnly;
    selectPerPage.value = String(state.perPage);
  }

  function saveState() {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function renderTable() {
    InventoryCommon.hideAlert('inventoryAlert');

    // AND条件での複合絞り込み
    let filtered = allProducts.filter(item => {
      if (state.productCode && !(item.product_code || '').toLowerCase().includes(state.productCode.toLowerCase())) {
        return false;
      }
      if (state.maker && item.maker_name !== state.maker) {
        return false;
      }
      if (state.category && item.category !== state.category) {
        return false;
      }
      if (state.name && !(item.name || '').toLowerCase().includes(state.name.toLowerCase())) {
        return false;
      }
      if (state.outOfStockOnly && Number(item.stock) !== 0) {
        return false;
      }
      if (state.lowStockOnly && Number(item.stock) > 5) { // ← 追加
        return false;
      }
      return true;
    });

    // ソート処理
    filtered.sort((a, b) => {
      let valA = a[state.sortKey] ?? '';
      let valB = b[state.sortKey] ?? '';
      if (state.sortKey === 'price' || state.sortKey === 'stock') {
        valA = Number(valA);
        valB = Number(valB);
      } else {
        valA = String(valA);
        valB = String(valB);
      }
      if (valA < valB) return state.sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return state.sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    // ソートインジケータ更新
    document.querySelectorAll('.data-table th.sortable').forEach(th => {
      const indicator = th.querySelector('.sort-indicator');
      if (!indicator) return;
      const colKey = normalizeSortKey(th.dataset.sort);
      if (colKey === state.sortKey) {
        indicator.textContent = state.sortOrder === 'asc' ? '▲' : '▼';
      } else {
        indicator.textContent = '';
      }
    });

    const totalCount = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / state.perPage));
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    const startIdx = (state.currentPage - 1) * state.perPage;
    const pageItems = filtered.slice(startIdx, startIdx + state.perPage);

    tbody.innerHTML = '';

    if (totalCount === 0) {
      resultCountEl.style.display = 'none';
      InventoryCommon.showAlert('inventoryAlert', '該当するデータがありません。', 'error');
      renderPagination(1);
      return;
    }

    resultCountEl.style.display = 'block';
    resultCountEl.textContent = `検索結果：${totalCount}件`;

    pageItems.forEach(item => {
      const tr = document.createElement('tr');
      if (Number(item.stock) < Number(item.warning_stock ?? 5)) {
        tr.classList.add('row-warning');
      }

      tr.innerHTML = `
        <td>${escapeHtml(item.management_code)}</td>
        <td>${escapeHtml(item.maker_name || '')}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.product_code || '')}</td>
        <td>${escapeHtml(item.category || '')}</td>
        <td>${Number(item.price).toLocaleString()}円</td>
        <td>${Number(item.stock)}</td>
        <td><a href="/stationery/${item.id}" class="btn-link">詳細</a></td>
      `;
      tbody.appendChild(tr);
    });

    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    paginationEl.innerHTML = '';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'page-btn';
    prevBtn.textContent = '<';
    prevBtn.disabled = state.currentPage <= 1;
    prevBtn.addEventListener('click', () => {
      if (state.currentPage > 1) {
        state.currentPage--;
        saveState();
        renderTable();
      }
    });
    paginationEl.appendChild(prevBtn);

    for (let p = 1; p <= totalPages; p++) {
      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `page-btn ${p === state.currentPage ? 'active' : ''}`;
      pageBtn.textContent = String(p);
      pageBtn.addEventListener('click', () => {
        state.currentPage = p;
        saveState();
        renderTable();
      });
      paginationEl.appendChild(pageBtn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'page-btn';
    nextBtn.textContent = '>';
    nextBtn.disabled = state.currentPage >= totalPages;
    nextBtn.addEventListener('click', () => {
      if (state.currentPage < totalPages) {
        state.currentPage++;
        saveState();
        renderTable();
      }
    });
    paginationEl.appendChild(nextBtn);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 検索フォーム送信
  document.getElementById('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.productCode = inputCode.value.trim();
    state.maker = selectMaker.value;
    state.category = selectCategory.value;
    state.name = inputName.value.trim();
    state.outOfStockOnly = checkOutOnly.checked;
    state.lowStockOnly = checkLowOnly.checked;
    state.currentPage = 1;
    saveState();
    renderTable();
  });

  // 検索条件クリア
  document.getElementById('clearSearchBtn').addEventListener('click', () => {
    state.productCode = '';
    state.maker = '';
    state.category = '';
    state.name = '';
    state.outOfStockOnly = false;
    state.lowStockOnly = false;
    state.currentPage = 1;
    syncInputsFromState();
    saveState();
    renderTable();
  });

  // 表示件数切替
  selectPerPage.addEventListener('change', () => {
    state.perPage = parseInt(selectPerPage.value, 10) || 20;
    state.currentPage = 1;
    saveState();
    renderTable();
  });

  // 列見出しソート
  document.querySelectorAll('.data-table th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const key = normalizeSortKey(th.dataset.sort);
      if (state.sortKey === key) {
        state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        state.sortOrder = 'asc';
      }
      saveState();
      renderTable();
    });
  });

  await loadProductsFromApi();
});
