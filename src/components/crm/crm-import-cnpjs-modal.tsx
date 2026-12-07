"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface CnpjBatchItem {
  cnpjRaw: string;
  digits: string;
  formatted: string;
  status: "pendente" | "processando" | "adicionada" | "duplicada" | "invalido" | "erro";
  razaoSocial?: string;
  mensagem?: string;
}

interface FullEmpresaRow {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  site: string;
  telefone: string;
  email: string;
  cep: string;
  logradouro: string;
  numero: string;
  municipio: string;
  bairro: string;
  uf: string;
  data_abertura: string;
  num_colaboradores: string;
  faixa_colaboradores: string;
  faturamento_anual: string;
  cnae: string;
}

function normH(s: string): string {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function formatCnpj(d: string): string {
  if (d.length !== 14) return d;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

function isValidCnpj(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (base: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) sum += Number(base[i]) * weights[i];
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  const d1 = calc(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === Number(digits[12]) && d2 === Number(digits[13]);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function CrmImportCnpjsModal({
  existingCnpjs,
  onClose,
  onCompleted,
}: {
  existingCnpjs: string[];
  onClose: () => void;
  onCompleted: (msg: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<"cnpj_only" | "full_sheet">("cnpj_only");
  const [items, setItems] = useState<CnpjBatchItem[]>([]);
  const [fullRows, setFullRows] = useState<FullEmpresaRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const existingDigitsSet = new Set(
    existingCnpjs.map((c) => String(c || "").replace(/\D/g, "")).filter(Boolean)
  );

  const handleDownloadModelo = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      [
        "Documento (CNPJ/CPF)",
        "Nome",
        "Razão Social",
        "Site",
        "Telefone",
        "Email",
        "CEP",
        "Rua/Logradouro",
        "Número",
        "Cidade",
        "Bairro",
        "Estado",
        "Data de abertura",
        "Num. Colaboradores",
        "Faixa de Colaboradores",
        "Faturamento Anual",
        "CNAE",
      ],
      [
        "00.000.000/0001-91",
        "Empresa Exemplo",
        "EMPRESA EXEMPLO LTDA",
        "https://exemplo.com.br",
        "(27) 3333-0000",
        "contato@exemplo.com.br",
        "29.050-400",
        "Rua Manoel Feu Subtil",
        "60",
        "Vitória",
        "Enseada do Suá",
        "ES",
        "2010-05-01",
        "120",
        "100 a 249",
        "30000000",
        "6201501",
      ],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Empresas");
    XLSX.writeFile(wb, "modelo-empresas-crm.xlsx");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setItems([]);
    setFullRows([]);
    setFinished(false);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setParseError("A planilha não possui abas válidas.");
        return;
      }
      const sheet = wb.Sheets[firstSheet];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
      });

      if (!matrix || matrix.length === 0) {
        setParseError("Planilha vazia.");
        return;
      }

      const headers = (matrix[0] || []).map((c) => normH(String(c || "")));
      const findCol = (aliases: string[]) =>
        headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

      const idxRazao = findCol(["razaosocial", "razao"]);
      const idxNome = findCol(["nomefantasia", "nome"]);
      const idxCnpj = findCol(["documentocnpjcpf", "cnpj", "documento"]);

      // Se a planilha já traz Razão Social ou Nome + outras colunas -> importação direta instantânea!
      if ((idxRazao >= 0 || idxNome >= 0) && matrix.length >= 2) {
        setMode("full_sheet");
        const idxSite = findCol(["site", "website", "url"]);
        const idxTel = findCol(["telefone", "celular", "fone"]);
        const idxEmail = findCol(["email", "mail"]);
        const idxCep = findCol(["cep"]);
        const idxLogr = findCol(["rualogradouro", "logradouro", "endereco", "rua"]);
        const idxNum = findCol(["numero", "num"]);
        const idxCidade = findCol(["cidade", "municipio"]);
        const idxBairro = findCol(["bairro"]);
        const idxUf = findCol(["estado", "uf"]);
        const idxAbertura = findCol(["datadeabertura", "abertura"]);
        const idxNumColab = findCol(["numcolaboradores", "numerocolaboradores", "colaboradores"]);
        const idxFaixa = findCol(["faixadecolaboradores", "faixacolaboradores"]);
        const idxFat = findCol(["faturamentoanual", "faturamento"]);
        const idxCnae = findCol(["cnae"]);

        const parsed: FullEmpresaRow[] = [];
        for (let i = 1; i < matrix.length; i++) {
          const line = matrix[i] || [];
          const g = (idx: number) =>
            idx >= 0 && idx < line.length ? String(line[idx] ?? "").trim() : "";

          const razao = g(idxRazao);
          const nome = g(idxNome);
          if (!razao && !nome) continue;

          parsed.push({
            cnpj: g(idxCnpj),
            razao_social: razao && razao !== "#ERROR!" ? razao : nome,
            nome_fantasia: nome || razao,
            site: g(idxSite),
            telefone: g(idxTel),
            email: g(idxEmail),
            cep: g(idxCep),
            logradouro: g(idxLogr),
            numero: g(idxNum),
            municipio: g(idxCidade),
            bairro: g(idxBairro),
            uf: g(idxUf),
            data_abertura: g(idxAbertura),
            num_colaboradores: g(idxNumColab),
            faixa_colaboradores: g(idxFaixa),
            faturamento_anual: g(idxFat),
            cnae: g(idxCnae),
          });
        }

        if (parsed.length === 0) {
          setParseError("Nenhuma empresa válida encontrada na planilha.");
          return;
        }
        setFullRows(parsed);
        return;
      }

      // Caso contrário: planilha apenas de CNPJs (consulta automática na Receita Federal)
      setMode("cnpj_only");
      let cnpjColIdx = idxCnpj;
      const hasHeader =
        cnpjColIdx >= 0 ||
        (headers[0] && !/^\d{11,14}$/.test(headers[0]));
      if (cnpjColIdx < 0) cnpjColIdx = 0;

      const startRow = hasHeader ? 1 : 0;
      const seen = new Set<string>();
      const parsed: CnpjBatchItem[] = [];

      for (let i = startRow; i < matrix.length; i++) {
        const raw = String((matrix[i] || [])[cnpjColIdx] ?? "").trim();
        if (!raw) continue;
        let digits = raw.replace(/\D/g, "");
        if (digits.length > 0 && digits.length < 14 && digits.length >= 11) {
          digits = digits.padStart(14, "0");
        }
        if (!digits || seen.has(digits)) continue;
        seen.add(digits);

        const valid = isValidCnpj(digits);
        const alreadyExists = valid && existingDigitsSet.has(digits);

        parsed.push({
          cnpjRaw: raw,
          digits,
          formatted: digits.length === 14 ? formatCnpj(digits) : raw,
          status: !valid ? "invalido" : alreadyExists ? "duplicada" : "pendente",
          mensagem: !valid
            ? "Dígitos verificadores inválidos"
            : alreadyExists
            ? "CNPJ já cadastrado no CRM"
            : "Aguardando consulta",
        });
      }

      if (parsed.length === 0) {
        setParseError("Nenhum CNPJ encontrado na planilha.");
        return;
      }
      setItems(parsed);
    } catch {
      setParseError("Não foi possível ler o arquivo. Envie um arquivo .xls, .xlsx ou .csv válido.");
    }
  };

  const handleImportarPlanilhaCompleta = async () => {
    if (fullRows.length === 0) return;
    setRunning(true);
    setParseError(null);
    setProgress({ current: 0, total: fullRows.length });

    let totalImportadas = 0;
    let totalDuplicadas = 0;
    const chunkSize = 250;

    try {
      for (let i = 0; i < fullRows.length; i += chunkSize) {
        const chunk = fullRows.slice(i, i + chunkSize);
        const res = await fetch("/api/crm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            entity: "empresas_lote",
            empresas: chunk,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "Erro ao importar lote de empresas.");
        }
        totalImportadas += Number(json.importadas) || 0;
        totalDuplicadas += Number(json.ignoradasDuplicadas) || 0;
        setProgress({
          current: Math.min(fullRows.length, i + chunk.length),
          total: fullRows.length,
        });
      }
      setFinished(true);
      await onCompleted(
        `Carga concluída: ${totalImportadas} empresa(s) adicionada(s) em empresas_CRM${
          totalDuplicadas > 0 ? ` (${totalDuplicadas} já existente(s) ignorada(s))` : ""
        }.`
      );
      onClose();
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Erro de conexão durante a carga."
      );
    } finally {
      setRunning(false);
    }
  };

  const handleProcessarCnpjs = async () => {
    const pendentes = items.filter((it) => it.status === "pendente");
    if (pendentes.length === 0) return;

    setRunning(true);
    setFinished(false);
    setProgress({ current: 0, total: pendentes.length });

    let adicionadas = 0;
    let erros = 0;
    const nextList = [...items];

    for (let idx = 0; idx < nextList.length; idx++) {
      const it = nextList[idx];
      if (it.status !== "pendente") continue;

      nextList[idx] = { ...it, status: "processando", mensagem: "Consultando Receita..." };
      setItems([...nextList]);

      try {
        const resCnpj = await fetch(
          `/api/crm/cnpj?cnpj=${encodeURIComponent(it.digits)}`,
          { method: "GET", credentials: "include", cache: "no-store" }
        );
        const jsonCnpj = await resCnpj.json();
        if (!resCnpj.ok || !jsonCnpj?.success || !jsonCnpj?.empresa) {
          erros++;
          nextList[idx] = {
            ...it,
            status: "erro",
            mensagem: jsonCnpj?.error || "CNPJ não encontrado na consulta",
          };
        } else {
          const emp = jsonCnpj.empresa;
          const resSave = await fetch("/api/crm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              entity: "empresa",
              ...emp,
              contatos_ids: [],
            }),
          });
          const jsonSave = await resSave.json();
          if (!resSave.ok || !jsonSave?.success) {
            erros++;
            nextList[idx] = {
              ...it,
              status: "erro",
              mensagem: jsonSave?.error || "Erro ao gravar empresa",
            };
          } else {
            adicionadas++;
            nextList[idx] = {
              ...it,
              status: "adicionada",
              razaoSocial: emp.nome_fantasia || emp.razao_social,
              mensagem: `Adicionada (${emp.fonte || "OK"})`,
            };
          }
        }
      } catch {
        erros++;
        nextList[idx] = {
          ...it,
          status: "erro",
          mensagem: "Erro de rede ao consultar CNPJ",
        };
      }

      setProgress((p) => ({ ...p, current: p.current + 1 }));
      setItems([...nextList]);
      await sleep(350);
    }

    setRunning(false);
    setFinished(true);
    await onCompleted(
      `Importação de CNPJs concluída: ${adicionadas} empresa(s) validada(s) e adicionada(s)${
        erros > 0 ? `, ${erros} com falha na consulta` : ""
      }.`
    );
  };

  const pendentesCount = items.filter((i) => i.status === "pendente").length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#ea580c]" />
              Importar Empresas / CNPJs (.xls / .xlsx)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aceita planilha completa (Razão Social, CNPJ, Colaboradores, Faturamento, CNAE) ou lista apenas de CNPJs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#18345B]/20 bg-[#18345B]/5 dark:bg-blue-950/20 px-3.5 py-2.5 text-xs">
          <span>
            <strong>Detecção automática:</strong> planilha completa importa em segundos; só CNPJ consulta a Receita.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadModelo}
            className="h-7 text-[11px] font-bold"
          >
            <Download className="mr-1 h-3 w-3" />
            Baixar Modelo (.xlsx)
          </Button>
        </div>

        {!running && (
          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-5 cursor-pointer hover:border-[#ea580c]/60 transition">
            <Upload className="h-6 w-6 text-[#ea580c] mb-1.5" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {fileName || "Clique para selecionar planilha .xls, .xlsx ou .csv"}
            </span>
            <input
              type="file"
              accept=".xls,.xlsx,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        )}

        {parseError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
            {parseError}
          </div>
        )}

        {running && (
          <div className="rounded-xl border border-[#ea580c]/30 bg-[#ea580c]/10 px-3.5 py-2.5 text-xs font-bold text-[#ea580c] flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Importando empresas ({progress.current}/{progress.total})...
            </span>
            <span>
              {progress.total > 0
                ? `${Math.round((progress.current / progress.total) * 100)}%`
                : "0%"}
            </span>
          </div>
        )}

        {/* Prévia: Modo Planilha Completa */}
        {mode === "full_sheet" && fullRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                Planilha completa detectada: {fullRows.length} empresa(s) pronta(s) para carga direta
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-56">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-2.5 py-1.5">CNPJ</th>
                    <th className="px-2.5 py-1.5">Empresa</th>
                    <th className="px-2.5 py-1.5">Colab. / Faixa</th>
                    <th className="px-2.5 py-1.5">CNAE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fullRows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td className="px-2.5 py-1.5 font-mono">{r.cnpj || "—"}</td>
                      <td className="px-2.5 py-1.5 font-semibold truncate max-w-[200px]">
                        {r.nome_fantasia || r.razao_social}
                      </td>
                      <td className="px-2.5 py-1.5">
                        {[r.num_colaboradores, r.faixa_colaboradores]
                          .filter(Boolean)
                          .join(" • ") || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono">{r.cnae || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Prévia: Modo Apenas CNPJs */}
        {mode === "cnpj_only" && items.length > 0 && (
          <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-64">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2">CNPJ</th>
                  <th className="px-3 py-2">Empresa</th>
                  <th className="px-3 py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((it, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-mono font-semibold">
                      {it.formatted}
                    </td>
                    <td className="px-3 py-2 truncate max-w-[200px]">
                      {it.razaoSocial || "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {it.status === "adicionada" ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {it.mensagem}
                        </span>
                      ) : it.status === "processando" ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#ea580c]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Consultando...
                        </span>
                      ) : it.status === "invalido" || it.status === "erro" ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {it.mensagem}
                        </span>
                      ) : (
                        <span className="text-slate-500">{it.mensagem}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
          <span className="text-xs text-slate-500">
            {mode === "full_sheet" && fullRows.length > 0
              ? `${fullRows.length} empresa(s) pronta(s) para carga`
              : items.length > 0
              ? `${items.length} linha(s) • ${pendentesCount} CNPJ(s) novo(s)`
              : "Aguardando arquivo"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={running}
              onClick={onClose}
            >
              {finished ? "Fechar" : "Cancelar"}
            </Button>
            {!finished && mode === "full_sheet" && fullRows.length > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={running}
                onClick={handleImportarPlanilhaCompleta}
                className="bg-[#18345B] hover:bg-[#142C52] text-white font-bold"
              >
                {running ? "Importando..." : `Importar ${fullRows.length} Empresas`}
              </Button>
            )}
            {!finished && mode === "cnpj_only" && (
              <Button
                type="button"
                size="sm"
                disabled={pendentesCount === 0 || running}
                onClick={handleProcessarCnpjs}
                className="bg-[#18345B] hover:bg-[#142C52] text-white font-bold"
              >
                {running
                  ? "Processando..."
                  : `Validar e Importar (${pendentesCount})`}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
