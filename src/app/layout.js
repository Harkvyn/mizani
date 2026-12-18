import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export const metadata = {
  metadataBase: new URL(process.env.AUTH_URL || "http://localhost:3000"),
  title: { default: "MIZANI · Klinik Hukum", template: "%s · MIZANI" },
  description:
    "Ajukan konsultasi hukum ke Klinik Hukum MIZANI, Malang. Jadwal langsung dibuat dan advokat yang menangani bidang Anda segera menerima kasus Anda.",
  openGraph: {
    title: "MIZANI · Klinik Hukum",
    description: "Law with integrity, for humanity. Ajukan konsultasi hukum dalam beberapa menit.",
    images: ["/images/hero-bg.webp"],
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
