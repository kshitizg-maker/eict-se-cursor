const state = {
  columns: [],
  rows: [],
  filteredRows: [],
  filterValues: {},
  page: 1,
  pageSize: 25,
};

const csvFile = document.getElementById("csvFile");
const globalSearch = document.getElementById("globalSearch");
const pageSize = document.getElementById("pageSize");
const resetFilters = document.getElementById("resetFilters");
const filtersSection = document.getElementById("filtersSection");
const filtersContainer = document.getElementById("filtersContainer");
const tableHead = document.querySelector("#dataTable thead");
const tableBody = document.querySelector("#dataTable tbody");
const summaryText = document.getElementById("summaryText");
const emptyState = document.getElementById("emptyState");
const prevPage = document.getElementById("prevPage");
const nextPage = document.getElementById("nextPage");
const pageInfo = document.getElementById("pageInfo");

csvFile.addEventListener("change", onFileChange);
globalSearch.addEventListener("input", () => {
  state.page = 1;
  applyFilters();
});
pageSize.addEventListener("change", () => {
  state.pageSize = Number(pageSize.value);
  state.page = 1;
  renderTable();
});
resetFilters.addEventListener("click", () => {
  state.filterValues = {};
  globalSearch.value = "";
  state.page = 1;
  renderFilterControls();
  applyFilters();
});
prevPage.addEventListener("click", () => {
  if (state.page > 1) {
    state.page -= 1;
    renderTable();
  }
});
nextPage.addEventListener("click", () => {
  const maxPage = Math.max(1, Math.ceil(state.filteredRows.length / state.pageSize));
  if (state.page < maxPage) {
    state.page += 1;
    renderTable();
  }
});

function onFileChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      if (!results.data || !results.data.length) {
        clearData("No rows found in this CSV.");
        return;
      }

      const rows = results.data.map((row) => normalizeRow(row));
      const columns = Object.keys(rows[0] || {}).filter((c) => c.trim().length > 0);

      state.rows = rows;
      state.columns = columns;
      state.page = 1;
      state.pageSize = Number(pageSize.value);
      state.filterValues = {};

      renderHeader();
      renderFilterControls();
      applyFilters();
      filtersSection.classList.remove("hidden");
    },
    error: () => {
      clearData("Could not parse CSV. Please verify the file format.");
    },
  });
}

function normalizeRow(row) {
  const normalized = {};
  for (const key of Object.keys(row)) {
    normalized[key.trim()] = String(row[key] ?? "").trim();
  }
  return normalized;
}

function clearData(message) {
  state.columns = [];
  state.rows = [];
  state.filteredRows = [];
  state.filterValues = {};
  tableHead.innerHTML = "";
  tableBody.innerHTML = "";
  filtersContainer.innerHTML = "";
  filtersSection.classList.add("hidden");
  summaryText.textContent = message;
  emptyState.textContent = message;
  emptyState.classList.remove("hidden");
  pageInfo.textContent = "Page 0 of 0";
}

function renderHeader() {
  const tr = document.createElement("tr");
  for (const col of state.columns) {
    const th = document.createElement("th");
    th.textContent = col;
    tr.appendChild(th);
  }
  tableHead.innerHTML = "";
  tableHead.appendChild(tr);
}

function renderFilterControls() {
  filtersContainer.innerHTML = "";
  const prioritized = prioritizeColumns(state.columns);
  const topColumns = prioritized.slice(0, Math.min(8, prioritized.length));

  for (const col of topColumns) {
    const values = uniqueValues(col);
    const filterItem = document.createElement("div");
    filterItem.className = "filter-item";

    const label = document.createElement("label");
    label.textContent = col;
    filterItem.appendChild(label);

    const select = document.createElement("select");
    const allOpt = document.createElement("option");
    allOpt.value = "";
    allOpt.textContent = "All";
    select.appendChild(allOpt);

    for (const value of values.slice(0, 300)) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value || "(empty)";
      select.appendChild(opt);
    }

    select.value = state.filterValues[col] ?? "";
    select.addEventListener("change", () => {
      state.filterValues[col] = select.value;
      state.page = 1;
      applyFilters();
    });

    filterItem.appendChild(select);
    filtersContainer.appendChild(filterItem);
  }
}

function prioritizeColumns(columns) {
  const important = ["payment", "payment method", "method", "type", "status", "date", "amount"];
  return [...columns].sort((a, b) => {
    const al = a.toLowerCase();
    const bl = b.toLowerCase();
    const ar = important.findIndex((k) => al.includes(k));
    const br = important.findIndex((k) => bl.includes(k));
    return (ar === -1 ? 999 : ar) - (br === -1 ? 999 : br);
  });
}

function uniqueValues(column) {
  return [...new Set(state.rows.map((r) => r[column] ?? ""))].sort((a, b) => a.localeCompare(b));
}

function applyFilters() {
  const term = globalSearch.value.trim().toLowerCase();
  state.filteredRows = state.rows.filter((row) => {
    for (const col of Object.keys(state.filterValues)) {
      const selected = state.filterValues[col];
      if (selected && (row[col] ?? "") !== selected) return false;
    }

    if (!term) return true;
    return state.columns.some((c) => String(row[c] ?? "").toLowerCase().includes(term));
  });

  renderTable();
  renderSummary();
}

function renderSummary() {
  const total = state.rows.length;
  const visible = state.filteredRows.length;
  summaryText.textContent = `Showing ${visible} of ${total} rows.`;
}

function renderTable() {
  const totalRows = state.filteredRows.length;
  const maxPage = Math.max(1, Math.ceil(totalRows / state.pageSize));
  if (state.page > maxPage) state.page = maxPage;

  const start = (state.page - 1) * state.pageSize;
  const end = start + state.pageSize;
  const pageRows = state.filteredRows.slice(start, end);

  tableBody.innerHTML = "";
  for (const row of pageRows) {
    const tr = document.createElement("tr");
    for (const col of state.columns) {
      const td = document.createElement("td");
      td.textContent = row[col] ?? "";
      tr.appendChild(td);
    }
    tableBody.appendChild(tr);
  }

  emptyState.classList.toggle("hidden", totalRows > 0 || state.rows.length > 0);
  if (state.rows.length > 0 && totalRows === 0) {
    emptyState.textContent = "No rows match the current filters.";
    emptyState.classList.remove("hidden");
  } else if (state.rows.length === 0) {
    emptyState.textContent = "Load a CSV file to start.";
    emptyState.classList.remove("hidden");
  }

  pageInfo.textContent = `Page ${state.page} of ${maxPage}`;
  prevPage.disabled = state.page <= 1;
  nextPage.disabled = state.page >= maxPage;
}
