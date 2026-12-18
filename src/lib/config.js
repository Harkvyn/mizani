export const OFFICE = {
  name: "MIZANI",
  fullName: "Klinik Hukum MIZANI",
  address:
    "Jl. Candi Panggung Bar. No.66 E-1, Mojolangu, Kec. Lowokwaru, Kota Malang, Jawa Timur 65142",
  mapsUrl:
    "https://maps.google.com/?q=Jl.+Candi+Panggung+Bar.+No.66+E-1,+Mojolangu,+Kec.+Lowokwaru,+Kota+Malang,+Jawa+Timur+65142",
  whatsapp: "0811 3080 3083",
  whatsappUrl: "https://wa.me/6281130803083",
  email: "info@mizani.co.id",
};

export const PRACTICE_AREAS = [
  { id: 1, slug: "bisnis-perdata", name: "Hukum Bisnis & Perdata" },
  { id: 2, slug: "corporate", name: "Corporate & Legal Review" },
  { id: 3, slug: "keluarga-waris", name: "Hukum Keluarga & Waris" },
  { id: 4, slug: "pidana", name: "Hukum Pidana & Pendampingan" },
  { id: 5, slug: "tanah-properti", name: "Sengketa Tanah & Properti" },
  { id: 6, slug: "ketenagakerjaan", name: "Ketenagakerjaan" },
  { id: 7, slug: "pro-bono", name: "Layanan Pro Bono / LBH MIZANI" },
  { id: 8, slug: "umum", name: "Konsultasi Umum / Lainnya" },
];

export const AREA_HINTS = {
  "bisnis-perdata": "Kontrak, utang usaha, wanprestasi, kerja sama bisnis",
  corporate: "Kepatuhan perusahaan, legal opinion, kontrak bisnis",
  "keluarga-waris": "Warisan, harta bersama, perceraian, hak asuh",
  pidana: "Panggilan polisi, saksi, korban, atau tersangka",
  "tanah-properti": "Sertifikat ganda, batas lahan, sewa properti",
  ketenagakerjaan: "PHK, pesangon, hubungan kerja",
  "pro-bono": "Masyarakat rentan & tidak mampu",
  umum: "Belum yakin masuk ranah hukum apa",
};

export const ROLE_LABEL = {
  ADMIN: "Admin",
  ADVOKAT: "Advokat",
  STAFF: "Staff",
  KEUANGAN: "Keuangan",
  CLIENT: "Client",
};

export const STAFF_ROLES = ["ADMIN", "ADVOKAT", "STAFF", "KEUANGAN"];

export const URGENCY_LABEL = { NORMAL: "Normal", MENDESAK: "Mendesak" };

export const DOC_STATUS_LABEL = {
  ADA: "Sudah ada dokumen",
  BELUM: "Belum ada dokumen",
  TELAAH: "Perlu ditelaah",
};

export const CHANNEL_LABEL = {
  WHATSAPP: "WhatsApp Official",
  MEET: "Google Meet",
  TATAP_MUKA: "Tatap muka di kantor",
};

export const CONSULT_STATUS_LABEL = {
  BARU: "Baru",
  TERJADWAL: "Terjadwal",
  SELESAI: "Selesai",
  BATAL: "Batal",
  TIDAK_HADIR: "Tidak hadir",
};

export const ENTITY_LABEL = {
  PAHAM: "PAHAM Indonesia",
  MIZANI: "MIZANI",
  AMP: "Agung Muji & Partners",
};

export const CASE_TYPE_LABEL = { BERBAYAR: "Berbayar", PRO_BONO: "Pro Bono" };

export const CASE_STATUS_LABEL = { AKTIF: "Aktif", SELESAI: "Selesai", DITUTUP: "Ditutup" };

export const TIMELINE_STATUS_LABEL = {
  RENCANA: "Rencana",
  BERJALAN: "Berjalan",
  SELESAI: "Selesai",
};

export const PROPOSAL_STATUS_LABEL = {
  DRAFT: "Draf",
  TERKIRIM: "Menunggu persetujuan",
  DISETUJUI: "Disetujui",
  DITOLAK: "Ditolak",
};

export const INVOICE_STATUS_LABEL = {
  TERKIRIM: "Belum dibayar",
  SEBAGIAN: "Dibayar sebagian",
  LUNAS: "Lunas",
  BATAL: "Batal",
};

export const INSTALLMENT_KIND_LABEL = {
  LUNAS: "Lunas sekali bayar",
  DP: "DP",
  PELUNASAN: "Pelunasan",
  TERMIN: "Termin",
  SUCCESS_FEE: "Success fee",
};
export const INSTALLMENT_KINDS = Object.keys(INSTALLMENT_KIND_LABEL);

export const PAYMENT_STATUS_LABEL = {
  MENUNGGU: "Menunggu verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  DITOLAK: "Ditolak",
};

export const EXPENSE_KIND_LABEL = {
  OPERASIONAL: "Operasional kantor",
  BIAYA_PERKARA: "Biaya perkara",
  FEE_ADVOKAT: "Fee advokat",
};

export const DOCUMENT_CATEGORIES = [
  "Identitas",
  "Bukti",
  "Surat kuasa",
  "Gugatan / putusan",
  "Korespondensi",
  "Bukti transfer",
  "Lainnya",
];

export const DURATIONS = [30, 60, 120];
