/**
 * SC-05 履歴画面 JavaScript
 * - 入出庫履歴・商品操作履歴の統合表示
 * - 管理者：全履歴閲覧可／一般ユーザー：自分が実行した入出庫履歴のみ閲覧可
 * - 複合検索（製品番号・商品名：部分一致／メーカー・カテゴリー・操作種別：選択式）
 * - 30件／ページ固定のページネーション
 * - 行クリック時の変更前・変更後詳細モーダル表示
 */
document.addEventListener('DOMContentLoaded', () => {
  const PER_PAGE = 30;
  let currentPage = 1;
  let filterState = {
    productCode: '',
    maker: '',
    category: '',
    name: '',
    action: ''
  };

  const inputCode = document.getElementById('histProductCode');
  const selectMaker = document.getElementById('histMaker');
  const selectCategory = document.getElementById('histCategory');
  const inputName = document.getElementById('histProductName');
  const selectAction = document.getElementById('histActionType');
  const tbody = document.getElementById('historyTableBody');
  const paginationEl = document.getElementById('historyPagination');

  function populateFilterOptions() {
    const allHistory = InventoryCommon.getHistory();
    const makers = [...new Set(allHistory.map(h => h.maker).filter(Boolean))];
    const categories = [...new Set(allHistory.map(h => h.category).filter(Boolean))];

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

  function renderHistory() {
    InventoryCommon.hideAlert('historyAlert');
    const role = InventoryCommon.getRole();
    const currentUser = InventoryCommon.getUserName();
    let list = InventoryCommon.getHistory();

    // 一般ユーザーは本人が実行した入出庫履歴のみ閲覧可能
    if (role !== 'admin') {
      list = list.filter(h => h.actor === currentUser && (h.action === '入庫' || h.action === '出庫'));
    }

    // 検索条件の適用
    list = list.filter(item => {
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
      if (filterState.action && item.action !== filterState.action) {
        return false;
      }
      return true;
    });

    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * PER_PAGE;
    const pageItems = list.slice(startIdx, startIdx + PER_PAGE);

    tbody.innerHTML = '';

    if (totalCount === 0) {
      InventoryCommon.showAlert('historyAlert', '該当するデータがありません。', 'error');
      renderPagination(1);
      return;
    }

    pageItems.forEach(item => {
      const tr = document.createElement('tr');
      tr.className = 'clickable-row';
      tr.title = 'クリックして操作詳細を表示';
      tr.innerHTML = `
        <td>${escapeHtml(item.datetime)}</td>
        <td>${escapeHtml(item.control_number)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.action)}</td>
        <td>${escapeHtml(item.quantity)}</td>
        <td>${escapeHtml(item.before_val)}</td>
        <td>${escapeHtml(item.after_val)}</td>
        <td>${escapeHtml(item.actor)}</td>
      `;
      tr.addEventListener('click', () => {
        openHistoryDetailModal(item);
      });
      tbody.appendChild(tr);
    });

    renderPagination(totalPages);
  }

  function openHistoryDetailModal(item) {
    document.getElementById('histDetailDatetime').textContent = item.datetime;
    document.getElementById('histDetailControlNumber').textContent = item.control_number;
    document.getElementById('histDetailProductCode').textContent = item.product_code || '—';
    document.getElementById('histDetailMaker').textContent = item.maker || '—';
    document.getElementById('histDetailCategory').textContent = item.category || '—';
    document.getElementById('histDetailName').textContent = item.name;
    document.getElementById('histDetailAction').textContent = item.action;
    document.getElementById('histDetailQuantity').textContent = item.quantity;
    document.getElementById('histDetailBeforeAfter').textContent = `${item.before_val} → ${item.after_val}`;
    document.getElementById('histDetailActor').textContent = item.actor;
    document.getElementById('histDetailNote').textContent = item.detail || '—';
    document.getElementById('historyDetailModal').classList.add('show');
  }

  function renderPagination(totalPages) {
    paginationEl.innerHTML = '';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'page-btn';
    prevBtn.textContent = '<';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderHistory();
      }
    });
    paginationEl.appendChild(prevBtn);

    for (let p = 1; p <= totalPages; p++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `page-btn ${p === currentPage ? 'active' : ''}`;
      btn.textContent = String(p);
      btn.addEventListener('click', () => {
        currentPage = p;
        renderHistory();
      });
      paginationEl.appendChild(btn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'page-btn';
    nextBtn.textContent = '>';
    nextBtn.disabled = currentPage >= totalPages;
    nextBtn.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage++;
        renderHistory();
      }
    });
    paginationEl.appendChild(nextBtn);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  document.getElementById('historySearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    filterState.productCode = inputCode.value.trim();
    filterState.maker = selectMaker.value;
    filterState.category = selectCategory.value;
    filterState.name = inputName.value.trim();
    filterState.action = selectAction.value;
    currentPage = 1;
    renderHistory();
  });

  document.getElementById('closeHistoryDetailBtn').addEventListener('click', () => {
    document.getElementById('historyDetailModal').classList.remove('show');
  });
  document.getElementById('closeHistoryDetailFooterBtn').addEventListener('click', () => {
    document.getElementById('historyDetailModal').classList.remove('show');
  });

  InventoryCommon.initLayout(() => {
    currentPage = 1;
    renderHistory();
  });

  populateFilterOptions();
  renderHistory();
});
