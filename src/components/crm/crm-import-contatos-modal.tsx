"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ParsedContatoRow {
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  cargo_funcao: string;
  empresa: string;
  linkedin: string;
  origem_contato: string;
}

const LAYOUT_COLUNAS = [
  { ordem: 1, col: "Nome", obg: true, ex: "Mariana" },
  { ordem: 2, col: "Sobrenome", obg: false, ex: "Silva" },
  { ordem: 3, col: "Email", obg: false, ex: "mariana@empresa.com.br" },
  { ordem: 4, col: "Celular", obg: false, ex: "(11) 99999-8888" },
  { ordem: 5, col: "Cargo", obg: false, ex: "Diretora de RH" },
  { ordem: 6, col: "Empresa", obg: false, ex: "Empresa Exemplo Ltda" },
  { ordem: 7, col: "LinkedIn", obg: false, ex: "https://linkedin.com/in/marianasilva" },
  { ordem: 8, col: "Origem", obg: false, ex: "Importação Excel" },
];

function normHeader(h: string): string {
  return String(h || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function CrmImportContatosModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (msg: string) => Promise<void>;
}) {
  const [rows, setRows] = useState<ParsedContatoRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const handleDownloadModelo = () => {
    const headers = LAYOUT_COLUNAS.map((c) => c.col);
    const exemplo = LAYOUT_COLUNAS.map((c) => c.ex);
    const ws = XLSX.utils.aoa_to_sheet([headers, exemplo]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Contatos");
    XLSX.writeFile(wb, "modelo-contatos-crm-kantechrh.xlsx");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setRows([]);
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

      if (!matrix || matrix.length < 2) {
        setParseError("A planilha precisa ter cabeçalho na linha 1 e ao menos 1 contato.");
        return;
      }

      const rawHeaders = (matrix[0] || []).map((h) => normHeader(String(h || "")));
      const findCol = (aliases: string[], fallbackIdx: number) => {
        const idx = rawHeaders.findIndex((h) => aliases.includes(h));
        return idx >= 0 ? idx : fallbackIdx;
      };

      const idxNome = findCol(["nome", "firstname", "primeiro"], 0);
      const idxSobrenome = findCol(["sobrenome", "lastname", "apelido"], 1);
      const idxEmail = findCol(["email", "mail", "correio"], 2);
      const idxCelular = findCol(["celular", "telefone", "whatsapp", "fone", "phone"], 3);
      const idxCargo = findCol(["cargo", "cargofuncao", "funcao", "role", "titulo"], 4);
      const idxEmpresa = findCol(["empresa", "company", "organizacao"], 5);
      const idxLinkedin = findCol(["linkedin", "urllinkedin", "perfillinkedin"], 6);
      const idxOrigem = findCol(["origem", "origemcontato", "fonte", "source"], 7);

      const parsed: ParsedContatoRow[] = [];
      for (let i = 1; i < matrix.length; i++) {
        const line = matrix[i] || [];
        const getVal = (idx: number) =>
          idx >= 0 && idx < line.length ? String(line[idx] ?? "").trim() : "";

        const nome = getVal(idxNome);
        if (!nome) continue;

        parsed.push({
          nome,
          sobrenome: getVal(idxSobrenome),
          email: getVal(idxEmail).toLowerCase(),
          celular: getVal(idxCelular),
          cargo_funcao: getVal(idxCargo),
          empresa: getVal(idxEmpresa),
          linkedin: getVal(idxLinkedin),
          origem_contato: getVal(idxOrigem) || "Importação Excel",
        });
      }

      if (parsed.length === 0) {
        setParseError("Nenhum contato válido (com coluna Nome preenchida) encontrado.");
        return;
      }
      setRows(parsed);
    } catch {
      setParseError("Não foi possível ler o arquivo. Envie um arquivo .xls, .xlsx ou .csv válido.");
    }
  };

  const handleConfirmImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    setParseError(null);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          entity: "contatos_lote",
          contatos: rows,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setParseError(json?.error || "Erro ao importar contatos.");
        return;
      }
      const msg = `Importação concluída: ${json.importados} contato(s) adicionado(s)${
        json.ignoradosDuplicados
          ? `, ${json.ignoradosDuplicados} duplicado(s) ignorado(s)`
          : ""
      }.`;
      await onImported(msg);
      onClose();
    } catch {
      setParseError("Falha de conexão ao enviar os contatos.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#ea580c]" />
              Importar Contatos em Lote (.xls / .xlsx)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Envie uma planilha seguindo a sequência de colunas abaixo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Layout Oficial das Colunas */}
        <div className="rounded-xl border border-[#18345B]/20 bg-[#18345B]/5 dark:bg-blue-950/20 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#18345B] dark:text-blue-300">
              Layout Obrigatório (Sequência das Colunas na Linha 1)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadModelo}
              className="h-7 text-[11px] font-bold"
            >
              <Download className="mr-1 h-3 w-3" />
              Baixar Planilha Modelo (.xlsx)
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
            {LAYOUT_COLUNAS.map((c) => (
              <div
                key={c.ordem}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              >
                <div className="font-extrabold text-slate-800 dark:text-slate-100">
                  {c.ordem}. {c.col}
                  {c.obg && <span className="text-[#ea580c] ml-0.5">*</span>}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Ex: {c.ex}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Seletor de Arquivo */}
        <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-6 cursor-pointer hover:border-[#ea580c]/60 transition">
          <Upload className="h-6 w-6 text-[#ea580c] mb-1.5" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {fileName || "Clique para selecionar arquivo .xls, .xlsx ou .csv"}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5">
            Contatos com e-mail já existente serão ignorados automaticamente
          </span>
          <input
            type="file"
            accept=".xls,.xlsx,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {parseError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
            {parseError}
          </div>
        )}

        {/* Prévia dos Contatos */}
        {rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {rows.length} contato(s) pronto(s) para importação
              </span>
              <span className="text-[11px] text-slate-400">
                Mostrando os primeiros {Math.min(5, rows.length)}
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500">
                  <tr>
                    <th className="px-2.5 py-1.5">Nome</th>
                    <th className="px-2.5 py-1.5">Email</th>
                    <th className="px-2.5 py-1.5">Cargo</th>
                    <th className="px-2.5 py-1.5">Empresa</th>
                    <th className="px-2.5 py-1.5">LinkedIn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      <td className="px-2.5 py-1.5 font-semibold">
                        {r.nome} {r.sobrenome}
                      </td>
                      <td className="px-2.5 py-1.5">{r.email || "—"}</td>
                      <td className="px-2.5 py-1.5">{r.cargo_funcao || "—"}</td>
                      <td className="px-2.5 py-1.5">{r.empresa || "—"}</td>
                      <td className="px-2.5 py-1.5 truncate max-w-[140px]">
                        {r.linkedin || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={rows.length === 0 || importing}
            onClick={handleConfirmImport}
            className="bg-[#18345B] hover:bg-[#142C52] text-white font-bold"
          >
            {importing ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Importando...
              </>
            ) : (
              `Importar ${rows.length} Contato(s)`
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
