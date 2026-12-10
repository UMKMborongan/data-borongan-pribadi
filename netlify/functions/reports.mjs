
const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers });

const allowedFields = ["nama", "tanggal", "artikel", "pekerjaan", "qty"];

function cleanReport(row) {
  const item = {};

  for (const field of allowedFields) {
    item[field] = row[field];
  }

  if (
    ["nama", "tanggal", "artikel", "pekerjaan"].some(
      key => typeof item[key] !== "string" || !item[key].trim()
    )
  ) {
    throw new Error("Semua kolom wajib diisi.");
  }

  if (
    item.nama.length > 120 ||
    item.artikel.length > 180 ||
    item.pekerjaan.length > 180 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(item.tanggal) ||
    !Number.isInteger(Number(item.qty)) ||
    Number(item.qty) < 0
  ) {
    throw new Error("Format data tidak valid. Periksa tanggal dan QTY.");
  }

  item.qty = Number(item.qty);
  return item;
}

export default async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (!["GET", "POST", "PUT", "DELETE"].includes(request.method)) {
    return reply(405, { error: "Metode tidak diizinkan." });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return reply(500, {
      error: "Konfigurasi server belum lengkap."
    });
  }

  const endpoint =
    `${supabaseUrl.trim().replace(/\/+$/, "")}/rest/v1/reports`;

  const commonHeaders = {
    "apikey": serviceKey,
    "Content-Type": "application/json"
  };

  try {
    // BACA DATA
    if (request.method === "GET") {
      const url =
        `${endpoint}?select=id,nama,tanggal,artikel,pekerjaan,qty,created_at&order=created_at.desc&limit=5000`;

      const response = await fetch(url, {
        headers: commonHeaders
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        return reply(502, {
          error: "Gagal membaca database Supabase.",
          details: data.message || data
        });
      }

      return reply(200, { reports: data });
    }

    const body = await request.json();

    // TAMBAH DATA
    if (request.method === "POST") {
      if (
        !Array.isArray(body.reports) ||
        body.reports.length < 1 ||
        body.reports.length > 100
      ) {
        return reply(400, {
          error: "Kirim antara 1 sampai 100 baris sekaligus."
        });
      }

      let clean;

      try {
        clean = body.reports.map(cleanReport);
      } catch (error) {
        return reply(400, { error: error.message });
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          ...commonHeaders,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify(clean)
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        return reply(502, {
          error: "Gagal menyimpan ke Supabase.",
          details: detail.message || detail
        });
      }

      return reply(201, { inserted: clean.length });
    }

    // EDIT DATA
    if (request.method === "PUT") {
      const id = Number(body.id);

      if (!Number.isInteger(id) || id <= 0) {
        return reply(400, { error: "ID laporan tidak valid." });
      }

      let clean;

      try {
        clean = cleanReport(body.report || {});
      } catch (error) {
        return reply(400, { error: error.message });
      }

      const response = await fetch(
        `${endpoint}?id=eq.${encodeURIComponent(id)}&select=id`,
        {
          method: "PATCH",
          headers: {
            ...commonHeaders,
            "Prefer": "return=representation"
          },
          body: JSON.stringify(clean)
        }
      );

      const data = await response.json().catch(() => []);

      if (!response.ok) {
        return reply(502, {
          error: "Gagal mengedit laporan di Supabase.",
          details: data.message || data
        });
      }

      if (!Array.isArray(data) || data.length === 0) {
        return reply(404, { error: "Laporan tidak ditemukan." });
      }

      return reply(200, { updated: true });
    }

    // HAPUS DATA
    if (request.method === "DELETE") {
      const id = Number(body.id);

      if (!Number.isInteger(id) || id <= 0) {
        return reply(400, { error: "ID laporan tidak valid." });
      }

      const response = await fetch(
        `${endpoint}?id=eq.${encodeURIComponent(id)}&select=id`,
        {
          method: "DELETE",
          headers: {
            ...commonHeaders,
            "Prefer": "return=representation"
          }
        }
      );

      const data = await response.json().catch(() => []);

      if (!response.ok) {
        return reply(502, {
          error: "Gagal menghapus laporan di Supabase.",
          details: data.message || data
        });
      }

      if (!Array.isArray(data) || data.length === 0) {
        return reply(404, { error: "Laporan tidak ditemukan." });
      }

      return reply(200, { deleted: true });
    }

  } catch (error) {
    return reply(500, {
      error: "Terjadi kesalahan pada server.",
      details: error.message
    });
  }
};
