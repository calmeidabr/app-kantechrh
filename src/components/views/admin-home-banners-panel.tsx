"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  CheckCircle2,
  X,
  Loader2,
  Quote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { HomeBannerItem } from "@/app/api/home-banners/route";

export function AdminHomeBannersPanel() {
  const [banners, setBanners] = useState<HomeBannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [tipo, setTipo] = useState<"citacao" | "artigo">("artigo");
  const [texto, setTexto] = useState("");
  const [autor, setAutor] = useState("");
  const [tag, setTag] = useState("Liderança & Pessoas");
  const [urlLink, setUrlLink] = useState("");
  const [labelBotao, setLabelBotao] = useState("Ler artigo");
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchBanners = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/home-banners?all=1");
      const data = await res.json();
      setBanners(Array.isArray(data?.banners) ? data.banners : []);
      setIsFallback(Boolean(data?.fallback));
      setWarningMsg(data?.warning || null);
    } catch {
      setBanners([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBanners();
  }, [fetchBanners]);

  const openNewForm = () => {
    setEditingId(null);
    setTipo("artigo");
    setTexto("");
    setAutor("Blog KantechRH");
    setTag("Liderança & Pessoas");
    setUrlLink("https://blog.kantechrh.com.br/");
    setLabelBotao("Ler artigo");
    setAtivo(true);
    setShowForm(true);
  };

  const openEditForm = (item: HomeBannerItem) => {
    setEditingId(item.id);
    setTipo(item.tipo);
    setTexto(item.texto);
    setAutor(item.autor);
    setTag(item.tag);
    setUrlLink(item.url_link || "");
    setLabelBotao(item.label_botao || "Ler artigo");
    setAtivo(item.ativo);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) {
      showToast("⚠️ Preencha o texto da citação ou chamada.");
      return;
    }
    setSaving(true);
    try {
      const method = editingId && editingId > 0 ? "PUT" : "POST";
      const res = await fetch("/api/home-banners", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId && editingId > 0 ? editingId : undefined,
          tipo,
          texto: texto.trim().slice(0, 180),
          autor: autor.trim() || "KantechRH",
          tag: tag.trim() || "Liderança & Pessoas",
          url_link: urlLink.trim(),
          label_botao: labelBotao.trim() || "Ler artigo",
          ativo,
          ordem: editingId
            ? undefined
            : (banners.reduce((m, b) => Math.max(m, b.ordem || 0), 0) || 0) + 1,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error || "Falha ao salvar item.");
      }
      showToast(
        editingId
          ? "✅ Item atualizado no banner da Home!"
          : "✅ Nova frase/artigo adicionada ao banner da Home!"
      );
      setShowForm(false);
      await fetchBanners();
    } catch (err) {
      showToast(
        `❌ ${err instanceof Error ? err.message : "Erro ao salvar banner."}`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAtivo = async (item: HomeBannerItem) => {
    if (item.id <= 0) {
      showToast("⚠️ Crie a tabela home_banners no Supabase para editar itens.");
      return;
    }
    try {
      const res = await fetch("/api/home-banners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, ativo: !item.ativo }),
      });
      if (!res.ok) throw new Error("Erro ao alterar status");
      setBanners((prev) =>
        prev.map((b) => (b.id === item.id ? { ...b, ativo: !b.ativo } : b))
      );
    } catch {
      showToast("❌ Não foi possível alterar o status.");
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    const a = banners[index];
    const b = banners[targetIndex];
    if (a.id <= 0 || b.id <= 0) return;

    const ordemA = targetIndex + 1;
    const ordemB = index + 1;

    try {
      await Promise.all([
        fetch("/api/home-banners", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: a.id, ordem: ordemA }),
        }),
        fetch("/api/home-banners", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: b.id, ordem: ordemB }),
        }),
      ]);
      await fetchBanners();
    } catch {
      showToast("❌ Erro ao reordenar itens.");
    }
  };

  const handleDelete = async (item: HomeBannerItem) => {
    if (item.id <= 0) return;
    try {
      const res = await fetch(`/api/home-banners?id=${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao excluir");
      setBanners((prev) => prev.filter((b) => b.id !== item.id));
      showToast("🗑️ Item removido do carrossel.");
    } catch {
      showToast("❌ Erro ao excluir item.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Quote className="h-4 w-4 text-[#ea580c]" />
            <span>Curadoria &amp; Banner Rotativo da Home</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gerencie as citações de RH e chamadas de artigos exibidas no rodapé da HR Overview (Home).
          </p>
        </div>

        <Button
          size="sm"
          onClick={openNewForm}
          className="bg-[#0B0F19] hover:bg-[#1E293B] text-white text-xs font-semibold gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Nova Frase / Artigo
        </Button>
      </div>

      {toast && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-between">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {isFallback && (
        <div className="rounded-xl border border-amber-300/70 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Tabela `home_banners` ainda não detectada no Supabase.</strong>{" "}
          Exibindo 3 itens padrão de curadoria. Execute o script{" "}
          <code>supabase_home_banners.sql</code> no SQL Editor do Supabase para salvar e editar itens diretamente por aqui.
          {warningMsg ? ` (${warningMsg})` : ""}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {editingId ? "Editar Frase / Artigo" : "Nova Frase / Artigo"}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Categoria / Tipo
              </label>
              <select
                value={tipo}
                onChange={(e) =>
                  setTipo(e.target.value === "artigo" ? "artigo" : "citacao")
                }
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium"
              >
                <option value="citacao">Citação</option>
                <option value="artigo">Artigo</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Tag / Selo
              </label>
              <Input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Ex.: People Analytics, Liderança..."
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Autor ou Fonte
              </label>
              <Input
                value={autor}
                onChange={(e) => setAutor(e.target.value)}
                placeholder="Ex.: Peter Drucker ou Blog KantechRH"
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Texto da Citação / Chamada *
              </label>
              <span
                className={`text-[10px] font-mono ${
                  texto.length > 165 ? "text-amber-600 font-bold" : "text-slate-400"
                }`}
              >
                {texto.length}/180
              </span>
            </div>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 180))}
              maxLength={180}
              rows={2}
              placeholder="Digite uma frase curta ou chamada de artigo (máx. 180 caracteres)..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0B0F19]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-6 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Link de Destino (Opcional)
              </label>
              <Input
                value={urlLink}
                onChange={(e) => setUrlLink(e.target.value)}
                placeholder="https://blog.kantechrh.com.br/..."
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Texto do Botão
              </label>
              <Input
                value={labelBotao}
                onChange={(e) => setLabelBotao(e.target.value)}
                placeholder="Ler artigo"
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <div className="sm:col-span-3 flex items-center h-9">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Ativo no carrossel</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowForm(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="bg-[#0B0F19] hover:bg-[#1E293B] text-white gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Salvar Item
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Tabela de itens cadastrados */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d]">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Carregando itens do banner...
          </div>
        ) : banners.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Nenhuma frase ou artigo cadastrado ainda. Clique em &ldquo;+ Nova Frase / Artigo&rdquo;.
          </div>
        ) : (
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-2">Status</th>
                <th className="px-2 py-2.5">Categoria</th>
                <th className="px-2 py-2.5">Texto / Frase</th>
                <th className="px-2 py-2.5">Autor / Fonte</th>
                <th className="px-2 py-2.5">Link</th>
                <th className="py-2.5 pl-2 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {banners.map((item, idx) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40"
                >
                  <td className="py-2.5 pl-4 pr-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleAtivo(item)}
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                        item.ativo
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                          : "bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                      }`}
                    >
                      {item.ativo ? "Ativo" : "Inativo"}
                    </button>
                  </td>
                  <td className="px-2 py-2.5 whitespace-nowrap">
                    <Badge variant="secondary" className="text-[10px]">
                      {item.tipo === "artigo" ? "Artigo" : "Citação"}
                    </Badge>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {item.tag}
                    </div>
                  </td>
                  <td className="px-2 py-2.5 max-w-[320px]">
                    <p className="line-clamp-2 font-medium text-slate-800 dark:text-slate-100">
                      &ldquo;{item.texto}&rdquo;
                    </p>
                  </td>
                  <td className="px-2 py-2.5 text-slate-500 dark:text-slate-400">
                    {item.autor}
                  </td>
                  <td className="px-2 py-2.5">
                    {item.url_link ? (
                      <a
                        href={item.url_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0369A1] dark:text-sky-400 hover:underline"
                      >
                        <span>{item.label_botao || "Link"}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 pl-2 pr-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || item.id <= 0}
                        onClick={() => void handleMove(idx, -1)}
                        title="Mover para cima"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === banners.length - 1 || item.id <= 0}
                        onClick={() => void handleMove(idx, 1)}
                        title="Mover para baixo"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        title="Editar"
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={item.id <= 0}
                        onClick={() => void handleDelete(item)}
                        title="Excluir"
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
