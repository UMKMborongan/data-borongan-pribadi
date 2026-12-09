const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
const reply = (status, body) => new Response(JSON.stringify(body), {status, headers});
const allowedFields = ["nama","tanggal","artikel","pekerjaan","qty"];

export default async (request) => {
  if (request.method === "OPTIONS") return new Response(null, {status:204, headers});
  if (!["GET","POST"].includes(request.method)) return reply(405,{error:"Metode tidak diizinkan."});

  const expectedCode = process.env.APP_ACCESS_CODE;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!expectedCode || !supabaseUrl || !serviceKey) {
    return reply(500,{error:"Konfigurasi server belum lengkap. Periksa environment variables Netlify."});
  }
  const suppliedCode = request.headers.get("x-access-code") || "";
  if (suppliedCode.length !== expectedCode.length ||
      !timingSafeEqual(suppliedCode, expectedCode)) {
    return reply(401,{error:"Kode akses salah atau tidak valid."});
  }

  const endpoint = `${supabaseUrl.replace(/\/$/,"")}/rest/v1/reports`;
  const commonHeaders = {
    "apikey": serviceKey,
    "Authorization": `Bearer ${serviceKey}`,
    "Content-Type":"application/json"
  };
  try {
    if (request.method === "GET") {
      const url = `${endpoint}?select=id,nama,tanggal,artikel,pekerjaan,qty,created_at&order=created_at.desc&limit=5000`;
      const response = await fetch(url,{headers:commonHeaders});
      const data = await response.json();
      if(!response.ok) return reply(502,{error:"Gagal membaca database Supabase.",details:data.message});
      return reply(200,{reports:data});
    }

    const body = await request.json();
    if (!Array.isArray(body.reports) || body.reports.length < 1 || body.reports.length > 100) {
      return reply(400,{error:"Kirim antara 1 sampai 100 baris sekaligus."});
    }
    const clean = [];
    for (const row of body.reports) {
      const item = {};
      for (const field of allowedFields) item[field] = row[field];
      if (["nama","tanggal","artikel","pekerjaan"].some(k => typeof item[k] !== "string" || !item[k].trim())) {
        return reply(400,{error:"Semua kolom wajib diisi."});
      }
      if (item.nama.length>120 || item.artikel.length>180 || item.pekerjaan.length>180 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(item.tanggal) ||
          !Number.isInteger(item.qty) || item.qty<0) {
        return reply(400,{error:"Format data tidak valid. Periksa tanggal dan QTY."});
      }
      clean.push(item);
    }
    const response = await fetch(endpoint,{method:"POST",headers:{...commonHeaders,"Prefer":"return=minimal"},body:JSON.stringify(clean)});
    if(!response.ok){
      const detail=await response.json().catch(()=>({}));
      return reply(502,{error:"Gagal menyimpan ke Supabase.",details:detail.message || detail});
    }
    return reply(201,{inserted:clean.length});
  } catch(error) {
    return reply(500,{error:"Terjadi kesalahan pada server.",details:error.message});
  }
};

function timingSafeEqual(a,b){
  let diff=0;
  for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
