import { getLinkUrl } from "@/lib/telegram";

export async function TelegramConnect({ user, compact = false }) {
  if (user.telegramChatId) {
    return (
      <div className={compact ? "" : "panel p-5"}>
        <p className="text-sm font-medium text-ink">Notifikasi Telegram aktif</p>
        <p className="hint">Kirim /stop ke bot untuk menonaktifkan.</p>
      </div>
    );
  }
  const url = await getLinkUrl(user.id);
  return (
    <div className={compact ? "" : "panel p-5"}>
      <p className="text-sm font-medium text-ink">Aktifkan notifikasi Telegram</p>
      <p className="hint">Untuk menerima kabar jadwal, perubahan, dan pengingat H-1.</p>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm mt-3">
          Buka bot Telegram
        </a>
      ) : (
        <p className="hint text-warn">Bot belum dikonfigurasi (TELEGRAM_BOT_USERNAME kosong).</p>
      )}
    </div>
  );
}
