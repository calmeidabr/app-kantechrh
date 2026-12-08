export interface IndexedRecord<T> {
  item: T;
  /** Texto normalizado (sem acentos, minúsculo) contendo TODOS os campos do registro */
  haystack: string;
  /** Apenas dígitos concatenados de todos os campos (para CNPJ, telefone, CEP, CNAE, valores) */
  digits: string;
  /** Texto normalizado do título principal (para priorizar relevância) */
  primary: string;
  /** Pares [labelDoCampo, valorOriginal] para mostrar onde o trecho deu match */
  fields: Array<{ label: string; value: string; norm: string; digits: string }>;
}

/**
 * Remove acentos, converte para minúsculas e colapsa espaços.
 */
export function normalizeText(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function extractDigits(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\D/g, "");
}

/**
 * Cria um índice pré-computado para busca instantânea em milhares de registros.
 */
export function buildSearchIndex<T>(
  items: T[],
  extractor: (item: T) => {
    primary: string;
    fields: Array<{ label: string; value: unknown }>;
  }
): IndexedRecord<T>[] {
  const result: IndexedRecord<T>[] = new Array(items.length);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const { primary, fields } = extractor(item);
    const normFields: IndexedRecord<T>["fields"] = [];
    const textParts: string[] = [];
    const digitParts: string[] = [];

    for (let j = 0; j < fields.length; j++) {
      const f = fields[j];
      const raw = f.value === null || f.value === undefined ? "" : String(f.value).trim();
      if (!raw) continue;
      const norm = normalizeText(raw);
      const dig = extractDigits(raw);
      if (norm) textParts.push(norm);
      if (dig) digitParts.push(dig);
      normFields.push({ label: f.label, value: raw, norm, digits: dig });
    }

    result[i] = {
      item,
      haystack: textParts.join(" "),
      digits: digitParts.join(" "),
      primary: normalizeText(primary),
      fields: normFields,
    };
  }

  return result;
}

export interface SmartSearchMatch<T> {
  item: T;
  score: number;
  matchedFields: Array<{ label: string; value: string }>;
}

/**
 * Executa busca inteligente multi-termo por qualquer trecho de qualquer campo.
 * - Ignora acentos e maiúsculas/minúsculas.
 * - Suporta múltiplos termos em qualquer ordem (AND).
 * - Faz match numérico ignorando máscara (CNPJ, telefone, CEP, CNAE, valores).
 * - Ordena por relevância (match no título principal primeiro).
 */
export function runSmartSearch<T>(
  index: IndexedRecord<T>[],
  query: string,
  options?: { limit?: number; includeMatchedFields?: boolean }
): SmartSearchMatch<T>[] {
  const normQuery = normalizeText(query);
  if (!normQuery) {
    const slice = options?.limit ? index.slice(0, options.limit) : index;
    return slice.map((rec) => ({ item: rec.item, score: 0, matchedFields: [] }));
  }

  const rawTokens = normQuery.split(" ").filter(Boolean);
  const tokens = rawTokens.map((t) => ({
    text: t,
    digits: extractDigits(t),
  }));

  const matches: SmartSearchMatch<T>[] = [];

  for (let i = 0; i < index.length; i++) {
    const rec = index[i];
    let allMatched = true;
    let score = 0;

    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      const textHit = rec.haystack.includes(tok.text);
      const digitHit =
        !textHit && tok.digits.length >= 2 && rec.digits.includes(tok.digits);

      if (!textHit && !digitHit) {
        allMatched = false;
        break;
      }

      if (rec.primary.startsWith(tok.text)) {
        score += 30;
      } else if (rec.primary.includes(tok.text)) {
        score += 15;
      } else {
        score += 5;
      }
    }

    if (!allMatched) continue;

    // Bônus se a frase inteira aparecer no título principal
    if (rec.primary.includes(normQuery)) {
      score += 40;
    }

    let matchedFields: Array<{ label: string; value: string }> = [];
    if (options?.includeMatchedFields) {
      for (let f = 0; f < rec.fields.length; f++) {
        const fld = rec.fields[f];
        const hit = tokens.some(
          (tok) =>
            fld.norm.includes(tok.text) ||
            (tok.digits.length >= 2 && fld.digits.includes(tok.digits))
        );
        if (hit) {
          matchedFields.push({ label: fld.label, value: fld.value });
          if (matchedFields.length >= 3) break;
        }
      }
    }

    matches.push({ item: rec.item, score, matchedFields });
  }

  matches.sort((a, b) => b.score - a.score);

  if (options?.limit && matches.length > options.limit) {
    return matches.slice(0, options.limit);
  }
  return matches;
}
