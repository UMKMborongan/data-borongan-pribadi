const API = "/.netlify/functions/reports";
const $ = (id) => document.getElementById(id);
let accessCode = "";
let allReports = [];

function setMessage(id, text, isError = false) {
  const el = $(id); el.textContent = text; el.style.color = isError ? "#b45309" : "#16805f";
}
async function api(method, payload) {
  const response = await fetch(API, {
    method,
    headers: {"Content-Type":"application/json", "x-access-code":accessCode},
    body: method === "GET" ? undefined : JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Permintaan gagal. Periksa koneksi dan pengaturan server.");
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
    <td><button type="button" class="remove-row" title="Hapus baris" aria-label="Hapus baris">×</button></td>`;
  tr.querySelector('[name="tanggal"]').value = values.tanggal || new Date().toISOString().slice(0,10);
  for (const key of ["nama","artikel","pekerjaan","qty"]) if (values[key] !== undefined) tr.querySelector(`[name="${key}"]`).value = values[key];
  tr.querySelector(".remove-row").addEventListener("click", () => { tr.remove(); renumberRows(); if (!$("entryRows").children.length) addRow(); });
  tbody.appendChild(tr);
}
function renumberRows(){[...$("entryRows").children].forEach((tr,i)=>tr.cells[0].textContent=i+1)}
function readEntryRows(){
  return [...$("entryRows").querySelectorAll("tr")].map((tr) => {
    const value = (name) => tr.querySelector(`[name="${name}"]`).value.trim();
    return {nama:value("nama"),tanggal:value("tanggal"),artikel:value("artikel"),pekerjaan:value("pekerjaan"),qty:value("qty")};
  });
}
async function unlock(code) {
  accessCode = code;
  // Validasi kode ke server melalui permintaan daftar data.
  await api("GET");
  sessionStorage.setItem("laporan_access_code", code);
  $("accessCard").hidden = true; $("appContent").hidden = false;
  $("entryRows").innerHTML = ""; addRow();
  await loadHistory();
}
function lockApp(){
  accessCode = ""; sessionStorage.removeItem("laporan_access_code");
  $("appContent").hidden = true; $("accessCard").hidden = false;
  $("accessCode").value = ""; setMessage("accessMessage","Aplikasi dikunci.");
}
async function loadHistory(){
  $("historyCount").textContent = "Memuat data…";
  try {
    const result = await api("GET");
    allReports = result.reports || [];
    renderHistory();
  } catch(err) { $("historyCount").textContent = err.message; }
}
function renderHistory(){
  const query = $("searchInput").value.toLowerCase().trim();
  const date = $("dateFilter").value;
  const filtered = allReports.filter(r => {
    const matchesText = [r.nama,r.artikel,r.pekerjaan].some(v => String(v || "").toLowerCase().includes(query));
    return matchesText && (!date || r.tanggal === date);
  });
  $("historyCount").textContent = `${filtered.length} baris laporan ditampilkan • ${allReports.length} total tersimpan`;
  const tbody = $("historyRows"); tbody.innerHTML = "";
  filtered.forEach((r,i) => {
    const tr = document.createElement("tr");
    const values = [i+1,r.nama,r.tanggal,r.artikel,r.pekerjaan,r.qty,formatDateTime(r.created_at)];
    values.forEach(v => { const td=document.createElement("td"); td.textContent=String(v ?? ""); tr.appendChild(td); });
    tbody.appendChild(tr);
  });
  $("emptyState").hidden = filtered.length !== 0;
}
function formatDateTime(value){
  if(!value) return "-";
  return new Date(value).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
}
function currentFiltered(){
  const query=$("searchInput").value.toLowerCase().trim(), date=$("dateFilter").value;
  return allReports.filter(r => [r.nama,r.artikel,r.pekerjaan].some(v=>String(v||"").toLowerCase().includes(query)) && (!date||r.tanggal===date));
}
$("accessForm").addEventListener("submit", async e => {
  e.preventDefault(); const button=e.submitter; button.disabled=true; setMessage("accessMessage","Memeriksa kode…");
  try { await unlock($("accessCode").value); setMessage("accessMessage",""); }
  catch(err){ accessCode=""; setMessage("accessMessage",err.message.includes("401")?"Kode akses salah.":err.message,true); }
  finally {button.disabled=false;}
});
$("addRowButton").addEventListener("click",()=>addRow());
$("submitButton").addEventListener("click",async()=>{
  const rows=readEntryRows();
  if(!rows.length || rows.some(r=>!r.nama||!r.tanggal||!r.artikel||!r.pekerjaan||r.qty===""||!Number.isInteger(Number(r.qty))||Number(r.qty)<0)){
    setMessage("submitMessage","Lengkapi semua kolom. QTY harus bilangan bulat 0 atau lebih.",true); return;
  }
  const button=$("submitButton"); button.disabled=true; setMessage("submitMessage","Mengirim laporan…");
  try {
    const result=await api("POST",{reports:rows.map(r=>({...r,qty:Number(r.qty)}))});
    setMessage("submitMessage",`${result.inserted} baris berhasil disimpan.`);
    $("entryRows").innerHTML=""; addRow(); await loadHistory();
  } catch(err){setMessage("submitMessage",err.message,true);}
  finally{button.disabled=false;}
});
document.querySelectorAll(".tab[data-view]").forEach(tab=>tab.addEventListener("click",()=>{
  document.querySelectorAll(".tab[data-view]").forEach(t=>t.classList.toggle("active",t===tab));
  document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!==tab.dataset.view);
  if(tab.dataset.view==="historyView") loadHistory();
}));
$("lockButton").addEventListener("click",lockApp);
$("refreshButton").addEventListener("click",loadHistory);
$("searchInput").addEventListener("input",renderHistory);
$("dateFilter").addEventListener("change",renderHistory);
$("exportButton").addEventListener("click",()=>{
  const rows=currentFiltered();
  if(!rows.length){alert("Tidak ada data untuk diunduh.");return;}
  if(!window.XLSX){alert("Fitur Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.");return;}
  const data=rows.map((r,i)=>({"NO":i+1,"NAMA":r.nama,"TANGGAL":r.tanggal,"ARTIKEL":r.artikel,"PEKERJAAN":r.pekerjaan,"QTY":r.qty,"WAKTU KIRIM":formatDateTime(r.created_at)}));
  const ws=XLSX.utils.json_to_sheet(data);
  ws["!cols"]=[{wch:6},{wch:24},{wch:14},{wch:24},{wch:24},{wch:10},{wch:23}];
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,"Laporan");
  XLSX.writeFile(wb,`laporan-pribadi-${new Date().toISOString().slice(0,10)}.xlsx`);
});
(async()=>{
  const saved=sessionStorage.getItem("laporan_access_code");
  if(saved){try{await unlock(saved);}catch{sessionStorage.removeItem("laporan_access_code");}}
})();
