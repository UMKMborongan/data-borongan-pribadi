
const API = "/.netlify/functions/reports";
const $ = (id) => document.getElementById(id);
let allReports = [];

function setMessage(id, text, isError = false) {
  const el = $(id);
  el.textContent = text;
  el.style.color = isError ? "#b45309" : "#16805f";
}

async function api(method, payload) {
  const response = await fetch(API, {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Permintaan gagal.");
  }

  return data;
}

function addRow(values = {}) {
  const tbody = $("entryRows");
  const tr = document.createElement("tr");
  const number = tbody.children.length + 1;

  tr.innerHTML = `<td>${number}</td>
    <td><input name="nama" aria-label="Nama" placeholder="Nama" maxlength="120" required></td>
    <td><input name="tanggal" aria-label="Tanggal" type="date" required></td>
    <td><input name="artikel" aria-label="Artikel" placeholder="Artikel" maxlength="180" required></td>
    <td><input name="pekerjaan" aria-label="Pekerjaan" placeholder="Pekerjaan" maxlength="180" required></td>
    <td><input name="qty" class="qty" aria-label="Qty" type="number" min="0" step="1" placeholder="0" required></td>
    <td><button type="button" class="remove-row" title="Hapus baris">×</button></td>`;

  tr.querySelector('[name="tanggal"]').value =
    values.tanggal || new Date().toISOString().slice(0, 10);

  for (const key of ["nama", "artikel", "pekerjaan", "qty"]) {
    if (values[key] !== undefined) {
      tr.querySelector(`[name="${key}"]`).value = values[key];
    }
  }

  tr.querySelector(".remove-row").addEventListener("click", () => {
    tr.remove();
    renumberRows();
    if (!$("entryRows").children.length) addRow();
  });

  tbody.appendChild(tr);
  return tr;
}

function renumberRows() {
  [...$("entryRows").children].forEach((tr, i) => {
    tr.cells[0].textContent = i + 1;
  });
}

function readEntryRows() {
  return [...$("entryRows").querySelectorAll("tr")].map(tr => {
    const value = name =>
      tr.querySelector(`[name="${name}"]`).value.trim();

    return {
      nama: value("nama"),
      tanggal: value("tanggal"),
      artikel: value("artikel"),
      pekerjaan: value("pekerjaan"),
      qty: value("qty")
    };
  });
}

function validReport(r) {
  return !!(
    r.nama &&
    r.tanggal &&
    r.artikel &&
    r.pekerjaan &&
    r.qty !== "" &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.tanggal) &&
    Number.isInteger(Number(r.qty)) &&
    Number(r.qty) >= 0
  );
}

async function initializeApp() {
  $("entryRows").innerHTML = "";
  addRow();
  await loadHistory();
}

async function loadHistory() {
  $("historyCount").textContent = "Memuat data…";

  try {
    const result = await api("GET");
    allReports = result.reports || [];
    renderHistory();
  } catch (err) {
    $("historyCount").textContent = err.message;
  }
}

function formatDateTime(value) {
  if (!value) return "-";

  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function renderHistory() {
  const query = $("searchInput").value.toLowerCase().trim();
  const date = $("dateFilter").value;

  const filtered = allReports.filter(r => {
    const matchesText = [r.nama, r.artikel, r.pekerjaan]
      .some(v => String(v || "").toLowerCase().includes(query));

    return matchesText && (!date || r.tanggal === date);
  });

  $("historyCount").textContent =
    `${filtered.length} baris laporan ditampilkan • ${allReports.length} total tersimpan`;

  const tbody = $("historyRows");
  tbody.innerHTML = "";

  filtered.forEach((r, i) => {
    const tr = document.createElement("tr");

    const values = [
      i + 1,
      r.nama,
      r.tanggal,
      r.artikel,
      r.pekerjaan,
      r.qty,
      formatDateTime(r.created_at)
    ];

    values.forEach(v => {
      const td = document.createElement("td");
      td.textContent = String(v ?? "");
      tr.appendChild(td);
    });

    // Kolom tombol Edit dan Hapus
    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.className = "button secondary";
    editButton.addEventListener("click", () => editReport(r));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Hapus";
    deleteButton.className = "button danger";
    deleteButton.addEventListener("click", () => deleteReport(r));

    actionCell.append(editButton, deleteButton);
    tr.appendChild(actionCell);

    tbody.appendChild(tr);
  });

  $("emptyState").hidden = filtered.length !== 0;
}

// Edit laporan
async function editReport(report) {
  const updated = {};

  const fields = [
    ["tanggal", "Tanggal (YYYY-MM-DD)"],
    ["nama", "Nama"],
    ["artikel", "Artikel"],
    ["pekerjaan", "Pekerjaan"],
    ["qty", "QTY"]
  ];

  for (const [key, label] of fields) {
    const value = prompt(
      `Ubah ${label}:`,
      String(report[key] ?? "")
    );

    if (value === null) return;

    updated[key] = value.trim();
  }

  updated.qty = Number(updated.qty);

  if (!validReport(updated)) {
    alert("Data tidak valid. Periksa kembali semua kolom dan format tanggal.");
    return;
  }

  try {
    await api("PUT", {
      id: report.id,
      report: updated
    });

    alert("Laporan berhasil diperbarui.");
    await loadHistory();

  } catch (err) {
    alert("Gagal mengedit laporan: " + err.message);
  }
}

// Hapus laporan
async function deleteReport(report) {
  const confirmed = confirm(
    `Yakin ingin menghapus laporan milik ${report.nama} dengan artikel ${report.artikel}? Data yang dihapus tidak bisa dikembalikan.`
  );

  if (!confirmed) return;

  try {
    await api("DELETE", { id: report.id });

    alert("Laporan berhasil dihapus.");
    await loadHistory();

  } catch (err) {
    alert("Gagal menghapus laporan: " + err.message);
  }
}

// Enter untuk menambah baris input
$("entryRows").addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target.matches("input")) {
    event.preventDefault();
    const newRow = addRow();
    newRow.querySelector('[name="nama"]').focus();
  }
});

$("addRowButton").addEventListener("click", () => addRow());

// Kirim laporan baru
$("submitButton").addEventListener("click", async () => {
  const rows = readEntryRows();

  if (!rows.length || rows.some(r => !validReport(r))) {
    setMessage(
      "submitMessage",
      "Lengkapi semua kolom. QTY harus bilangan bulat 0 atau lebih.",
      true
    );
    return;
  }

  const button = $("submitButton");
  button.disabled = true;
  setMessage("submitMessage", "Mengirim laporan…");

  try {
    const result = await api("POST", {
      reports: rows.map(r => ({
        ...r,
        qty: Number(r.qty)
      }))
    });

    setMessage(
      "submitMessage",
      `${result.inserted} baris berhasil disimpan.`
    );

    $("entryRows").innerHTML = "";
    addRow();
    await loadHistory();

  } catch (err) {
    setMessage("submitMessage", err.message, true);
  } finally {
    button.disabled = false;
  }
});

// Navigasi tab
document.querySelectorAll(".tab[data-view]").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab[data-view]").forEach(t => {
      t.classList.toggle("active", t === tab);
    });

    document.querySelectorAll(".view").forEach(v => {
      v.hidden = v.id !== tab.dataset.view;
    });

    if (tab.dataset.view === "historyView") loadHistory();
  });
});

$("refreshButton").addEventListener("click", loadHistory);
$("searchInput").addEventListener("input", renderHistory);
$("dateFilter").addEventListener("change", renderHistory);

// Download Excel
$("exportButton").addEventListener("click", async () => {
  const rows = currentFiltered();

  if (!rows.length) {
    alert("Tidak ada data untuk diunduh.");
    return;
  }

  if (!window.ExcelJS) {
    alert("Library Excel belum termuat. Muat ulang halaman.");
    return;
  }

  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Laporan");

    worksheet.columns = [
      { header: "TANGGAL", key: "tanggal", width: 16 },
      { header: "NAMA", key: "nama", width: 24 },
      { header: "ARTIKEL", key: "artikel", width: 24 },
      { header: "PEKERJAAN", key: "pekerjaan", width: 24 },
      { header: "QTY", key: "qty", width: 12 }
    ];

    rows.forEach(r => {
      worksheet.addRow({
        tanggal: r.tanggal,
        nama: r.nama,
        artikel: r.artikel,
        pekerjaan: r.pekerjaan,
        qty: r.qty
      });
    });

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).alignment = {
      vertical: "middle",
      horizontal: "center"
    };

    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.autoFilter = { from: "A1", to: "E1" };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      `laporan-pribadi-${new Date().toISOString().slice(0, 10)}.xlsx`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

  } catch (err) {
    console.error(err);
    alert("Gagal membuat file Excel.");
  }
});

function currentFiltered() {
  const query = $("searchInput").value.toLowerCase().trim();
  const date = $("dateFilter").value;

  return allReports.filter(r =>
    [r.nama, r.artikel, r.pekerjaan]
      .some(v => String(v || "").toLowerCase().includes(query)) &&
    (!date || r.tanggal === date)
  );
}

initializeApp().catch(err => {
  $("historyCount").textContent = err.message;
  setMessage("submitMessage", err.message, true);
});
