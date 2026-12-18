import { OFFICE } from "@/lib/config";

export const metadata = { title: "Kebijakan Privasi" };

// Ubah ke false setelah isi bertanda [diisi kantor] dilengkapi dan ditinjau MIZANI
const DRAFT = true;

function Fill({ children }) {
  return <mark className="rounded bg-warn-soft px-1 text-warn">[diisi kantor: {children}]</mark>;
}

const SECTIONS = [
  {
    title: "Data yang kami kumpulkan",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Identitas akun Google yang Anda gunakan untuk masuk: nama, alamat email, dan foto profil.
        </li>
        <li>
          Data pengajuan: nama lengkap, nomor WhatsApp, kota/domisili, bidang permasalahan, tingkat
          urgensi, dan ringkasan kasus.
        </li>
        <li>Dokumen yang Anda unggah, termasuk bukti transfer pembayaran.</li>
        <li>Data jadwal konsultasi dan riwayat perubahannya.</li>
        <li>ID chat Telegram, hanya jika Anda mengaktifkan notifikasi Telegram.</li>
      </ul>
    ),
  },
  {
    title: "Tujuan penggunaan",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Menjadwalkan konsultasi dan menugaskan advokat yang menangani bidang Anda.</li>
        <li>Menghubungi Anda terkait jadwal, perkara, dan pembayaran.</li>
        <li>Menangani perkara, menyusun Proposal Jasa Hukum, dan mencatat pembayaran.</li>
        <li>
          Membaca nominal dari bukti transfer secara otomatis (OCR) di server kami sendiri, untuk
          diverifikasi petugas.
        </li>
      </ul>
    ),
  },
  {
    title: "Kerahasiaan",
    body: (
      <p>
        Kronologi dan dokumen perkara Anda dijaga kerahasiaannya berdasarkan Pasal 19 UU No. 18
        Tahun 2003 tentang Advokat. Dokumen internal dapat diakses Admin dan petugas yang ditugaskan
        dalam tim perkara. Keuangan dapat mengakses bukti transfer untuk verifikasi pembayaran. Anda
        dapat mengakses dokumen yang dibagikan kepada Anda dan unggahan Anda sendiri. Dokumen
        internal petugas tidak ditampilkan kepada Anda kecuali dibagikan.
      </p>
    ),
  },
  {
    title: "Layanan pihak ketiga",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Google: untuk masuk dengan akun Google, dan untuk membuat jadwal serta tautan Google Meet
          bila Anda memilih konsultasi online.
        </li>
        <li>Telegram: untuk mengirim notifikasi, hanya jika Anda mengaktifkannya.</li>
      </ul>
    ),
  },
  {
    title: "Penyimpanan dan lama penyimpanan",
    body: (
      <p>
        Data disimpan di server Biznet Gio, Jawa Barat, Indonesia dan disimpan selama{" "}
        <Fill>jangka waktu retensi yang ditetapkan MIZANI</Fill>.
      </p>
    ),
  },
  {
    title: "Hak Anda",
    body: (
      <p>
        Sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak meminta akses,
        perbaikan, penghapusan, atau penarikan persetujuan atas data pribadi Anda, dengan
        memperhatikan kewajiban hukum yang berlaku bagi advokat.{" "}
        <Fill>tata cara dan waktu tanggapan permintaan</Fill>
      </p>
    ),
  },
  {
    title: "Kontak",
    body: (
      <p>
        Pertanyaan terkait data pribadi dapat dikirim ke{" "}
        <a href={`mailto:${OFFICE.email}`} className="underline underline-offset-4">
          {OFFICE.email}
        </a>{" "}
        atau WhatsApp {OFFICE.whatsapp}. Penanggung jawab: Agung.
      </p>
    ),
  },
];

export default function KebijakanPrivasi() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      {DRAFT && (
        <p className="mb-6 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn">
          Draf: halaman ini menunggu peninjauan dan kelengkapan isi dari MIZANI.
        </p>
      )}
      <h1 className="text-3xl font-bold sm:text-4xl">Kebijakan Privasi</h1>
      <p className="mt-2 text-muted">
        Halaman ini menjelaskan data pribadi yang kami kumpulkan saat Anda menggunakan layanan{" "}
        {OFFICE.fullName}, dan bagaimana kami menggunakannya. Terakhir diperbarui:{" "}
        <Fill>tanggal</Fill>.
      </p>
      <div className="mt-10 space-y-8 leading-relaxed">
        {SECTIONS.map((s, i) => (
          <section key={s.title}>
            <h2 className="text-lg font-bold">
              <span className="num text-muted">{i + 1}.</span> {s.title}
            </h2>
            <div className="mt-2 text-ink/90">{s.body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
