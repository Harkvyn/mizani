import { getUser } from "@/lib/session";
import { parseRange, monthlyReport, caseReport, lawyerReport } from "@/lib/reports";

function csv(rows) {
  const cell = (v) => {
    const s = String(v ?? "");
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM supaya Excel membaca UTF-8 dengan benar
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\n");
}

export async function GET(req) {
  const user = await getUser();
  if (!user || !["ADMIN", "KEUANGAN"].includes(user.role))
    return new Response("forbidden", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const range = parseRange(sp);
  let rows;
  if (sp.jenis === "perkara") {
    const data = await caseReport(range);
    rows = [
      [
        "Kode",
        "Perkara",
        "Client",
        "Advokat",
        "Jenis",
        "Nilai kontrak",
        "Dibayar",
        "Sisa",
        "Biaya perkara",
        "Fee advokat",
        "Margin",
      ],
      ...data.map((r) => [
        r.code,
        r.title,
        r.client,
        r.lawyer,
        r.type,
        r.contract,
        r.paid,
        r.remaining,
        r.biayaPerkara,
        r.feeAdvokat,
        r.margin,
      ]),
    ];
  } else if (sp.jenis === "advokat") {
    const data = await lawyerReport(range);
    rows = [
      ["Advokat", "Konsultasi", "Perkara baru", "Pendapatan dari perkara", "Fee diterima"],
      ...data.map((r) => [r.name, r.consultations, r.cases, r.revenue, r.fee]),
    ];
  } else {
    const { rows: data, total } = await monthlyReport(range);
    rows = [
      ["Bulan", "Pemasukan", "Operasional", "Biaya perkara", "Fee advokat", "Profit bersih"],
      ...[...data, total].map((r) => [
        r.key,
        r.income,
        r.operasional,
        r.biayaPerkara,
        r.feeAdvokat,
        r.profit,
      ]),
    ];
  }
  const name = `laporan-${sp.jenis || "bulan"}-${range.from}-${range.to}${range.entity ? `-${range.entity}` : ""}.csv`;
  return new Response(csv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
    },
  });
}
