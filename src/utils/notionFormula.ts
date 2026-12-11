import type {
  DatabaseColumn,
  DatabaseFilterRule,
  DatabaseRow,
  DatabaseSortRule,
  NotionDatabase,
} from '../types/vault';

/**
 * Resolve a cell's display & raw value for any column type including Relation, Rollup, and Formula.
 */
export function resolveCellValue(
  row: DatabaseRow,
  col: DatabaseColumn,
  db: NotionDatabase,
  allDatabases: NotionDatabase[]
): string {
  if (col.type === 'relation') {
    const targetDb = allDatabases.find((d) => d.id === col.relationDatabaseId);
    const ids = getOwnCell(row.cells, col.id)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!targetDb || ids.length === 0) return '';
    return ids
      .map((id) => targetDb.rows.find((r) => r.id === id)?.title)
      .filter(Boolean)
      .join(', ');
  }

  if (col.type === 'rollup') {
    const relCol = db.columns.find((c) => c.id === col.rollupRelationColumnId);
    if (!relCol || !relCol.relationDatabaseId) return '—';
    const targetDb = allDatabases.find((d) => d.id === relCol.relationDatabaseId);
    if (!targetDb) return '—';
    const relatedIds = getOwnCell(row.cells, relCol.id)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const relatedRows = relatedIds
      .map((id) => targetDb.rows.find((r) => r.id === id))
      .filter((r): r is DatabaseRow => !!r);

    const agg = col.rollupAggregation || 'count';
    if (agg === 'count') return String(relatedRows.length);

    const values = relatedRows.map((r) =>
      col.rollupTargetColumnId === '__title__' || !col.rollupTargetColumnId
        ? r.title
        : getOwnCell(r.cells, col.rollupTargetColumnId)
    );
    if (agg === 'list') return values.filter(Boolean).join(', ') || '—';

    const nums = values.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
    if (nums.length === 0) return '0';
    const sum = nums.reduce((a, b) => a + b, 0);
    if (agg === 'sum') return Number.isInteger(sum) ? String(sum) : sum.toFixed(1);
    const avg = sum / nums.length;
    return Number.isInteger(avg) ? String(avg) : avg.toFixed(1);
  }

  if (col.type === 'formula') {
    return evaluateNotionFormula(col.formulaExpression || '', row, db, allDatabases);
  }

  return getOwnCell(row.cells, col.id);
}

/**
 * Safe Notion-style formula evaluator (no eval / new Function).
 * Supports:
 * - Property references: {Column Name} or {Name}
 * - Arithmetic: +, -, *, /
 * - Helper functions: round(x), ceil(x), floor(x), abs(x), max(a,b), min(a,b), len(s), upper(s), lower(s), concat(a,b,...), if(cond, yes, no)
 * - Comparisons inside if(): ==, !=, >=, <=, >, <
 */
const MAX_FORMULA_LEN = 1500;
const MAX_FORMULA_DEPTH = 48;

function getOwnCell(cells: Record<string, string> | undefined, key: string): string {
  if (!cells || !key || !Object.prototype.hasOwnProperty.call(cells, key)) return '';
  return cells[key] ?? '';
}

export function evaluateNotionFormula(
  expression: string,
  row: DatabaseRow,
  db: NotionDatabase,
  allDatabases: NotionDatabase[]
): string {
  const expr = expression.trim();
  if (!expr) return '—';
  if (expr.length > MAX_FORMULA_LEN) return 'Err';

  try {
    // Substitute {Property Name} tokens
    const substituted = expr.replace(/\{([^}]+)\}/g, (_m, rawName: string) => {
      const name = rawName.trim().toLowerCase();
      if (name === 'name' || name === 'title') {
        return JSON.stringify(row.title);
      }
      const targetCol = db.columns.find((c) => c.name.toLowerCase() === name);
      if (!targetCol || targetCol.type === 'formula') return '0';
      const val = resolveCellValue(row, targetCol, db, allDatabases);
      if (targetCol.type === 'number') {
        const n = parseFloat(val);
        return Number.isNaN(n) ? '0' : String(n);
      }
      if (targetCol.type === 'checkbox') {
        return val === 'true' ? 'true' : 'false';
      }
      if (/^-?\d+(\.\d+)?$/.test(val.trim())) {
        return val.trim();
      }
      return JSON.stringify(val);
    });

    const result = evalNode(substituted, 0);
    if (result === null || result === undefined) return '—';
    if (typeof result === 'number') {
      if (!Number.isFinite(result)) return '—';
      return Number.isInteger(result) ? String(result) : Number(result.toFixed(2)).toString();
    }
    return String(result);
  } catch {
    return 'Err';
  }
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let cur = '';
  let depth = 0;
  let inQuotes = false;
  let quoteChar = '';
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (inQuotes) {
      cur += ch;
      if (ch === quoteChar && argStr[i - 1] !== '\\') inQuotes = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuotes = true;
      quoteChar = ch;
      cur += ch;
    } else if (ch === '(') {
      depth++;
      cur += ch;
    } else if (ch === ')') {
      depth--;
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== '') args.push(cur.trim());
  return args;
}

function evalNode(raw: string, depth: number): string | number | boolean {
  if (depth > MAX_FORMULA_DEPTH) throw new Error('Formula nesting too deep');
  const s = raw.trim();
  if (!s) return '';

  // Strip enclosing parentheses if they wrap the entire expression (respecting quotes)
  if (s.startsWith('(') && s.endsWith(')')) {
    let parenDepth = 0;
    let wrapsAll = true;
    let inQ = false;
    let qC = '';
    for (let i = 0; i < s.length - 1; i++) {
      const c = s[i];
      if (inQ) {
        if (c === qC && s[i - 1] !== '\\') inQ = false;
        continue;
      }
      if (c === '"' || c === "'") {
        inQ = true;
        qC = c;
        continue;
      }
      if (c === '(') parenDepth++;
      else if (c === ')') parenDepth--;
      if (parenDepth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) return evalNode(s.slice(1, -1), depth + 1);
  }

  // String literal
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    // Check that no closing quote appears before end
    let unescapedInner = false;
    for (let i = 1; i < s.length - 1; i++) {
      if (s[i] === s[0] && s[i - 1] !== '\\') {
        unescapedInner = true;
        break;
      }
    }
    if (!unescapedInner) {
      return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
    }
  }

  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);

  // Function call: fnName(args)
  const fnMatch = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    // Ensure closing paren matches the opening paren of fnMatch
    const openIdx = s.indexOf('(');
    let parenDepth = 0;
    let matchesEnd = true;
    let inQ = false;
    let qC = '';
    for (let i = openIdx; i < s.length - 1; i++) {
      const c = s[i];
      if (inQ) {
        if (c === qC && s[i - 1] !== '\\') inQ = false;
        continue;
      }
      if (c === '"' || c === "'") {
        inQ = true;
        qC = c;
      } else if (c === '(') parenDepth++;
      else if (c === ')') {
        parenDepth--;
        if (parenDepth === 0) {
          matchesEnd = false;
          break;
        }
      }
    }
    if (matchesEnd) {
      const fn = fnMatch[1].toLowerCase();
      const args = splitTopLevelArgs(fnMatch[2]);
      if (fn === 'if' && args.length >= 3) {
        const cond = evalNode(args[0], depth + 1);
        return cond ? evalNode(args[1], depth + 1) : evalNode(args[2], depth + 1);
      }
      const vals = args.map((a) => evalNode(a, depth + 1));
      const nums = vals.map((v) => Number(v) || 0);
      switch (fn) {
        case 'round':
          return Math.round(nums[0] || 0);
        case 'ceil':
          return Math.ceil(nums[0] || 0);
        case 'floor':
          return Math.floor(nums[0] || 0);
        case 'abs':
          return Math.abs(nums[0] || 0);
        case 'max':
          return nums.length ? Math.max(...nums) : 0;
        case 'min':
          return nums.length ? Math.min(...nums) : 0;
        case 'len':
          return String(vals[0] ?? '').length;
        case 'upper':
          return String(vals[0] ?? '').toUpperCase();
        case 'lower':
          return String(vals[0] ?? '').toLowerCase();
        case 'concat':
          return vals.map((v) => String(v ?? '')).join('');
      }
    }
  }

  // Binary operators by precedence (lowest first): comparisons -> +,- -> *,/
  const opGroups = [
    ['==', '!=', '>=', '<=', '>', '<'],
    ['+', '-'],
    ['*', '/'],
  ];

  for (const ops of opGroups) {
    let parenDepth = 0;
    let inQuotes = false;
    let qChar = '';
    for (let i = s.length - 1; i >= 0; i--) {
      const ch = s[i];
      if (inQuotes) {
        if (ch === qChar && s[i - 1] !== '\\') inQuotes = false;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuotes = true;
        qChar = ch;
        continue;
      }
      if (ch === ')') parenDepth++;
      else if (ch === '(') parenDepth--;
      if (parenDepth !== 0) continue;

      for (const op of ops) {
        if (i - op.length + 1 > 0 && s.slice(i - op.length + 1, i + 1) === op) {
          const leftRaw = s.slice(0, i - op.length + 1).trim();
          const rightRaw = s.slice(i + 1).trim();
          if (!leftRaw || !rightRaw) continue;
          // Skip unary +/- immediately following another operator (e.g. `10 + -5`)
          if ((op === '+' || op === '-') && /[+\-*/=<>!]$/.test(leftRaw)) continue;
          const L = evalNode(leftRaw, depth + 1);
          const R = evalNode(rightRaw, depth + 1);
          switch (op) {
            case '==':
              return String(L).toLowerCase() === String(R).toLowerCase();
            case '!=':
              return String(L).toLowerCase() !== String(R).toLowerCase();
            case '>=':
              return Number(L) >= Number(R);
            case '<=':
              return Number(L) <= Number(R);
            case '>':
              return Number(L) > Number(R);
            case '<':
              return Number(L) < Number(R);
            case '+':
              return typeof L === 'string' || typeof R === 'string'
                ? `${L}${R}`
                : Number(L) + Number(R);
            case '-':
              return Number(L) - Number(R);
            case '*':
              return Number(L) * Number(R);
            case '/':
              return Number(R) === 0 ? 0 : Number(L) / Number(R);
          }
        }
      }
    }
  }

  // Unary minus on parenthesized/sub-expressions (e.g. `-(1 + 2)` or `--5`)
  if (s.startsWith('-')) {
    const inner = evalNode(s.slice(1), depth + 1);
    return -Number(inner);
  }
  if (s.startsWith('+')) {
    const inner = evalNode(s.slice(1), depth + 1);
    return Number(inner);
  }

  return s;
}

export function applyFiltersAndSorts(
  rows: DatabaseRow[],
  db: NotionDatabase,
  allDatabases: NotionDatabase[],
  searchQuery: string,
  filters: DatabaseFilterRule[],
  sorts: DatabaseSortRule[]
): DatabaseRow[] {
  const q = searchQuery.trim().toLowerCase();

  const getValue = (row: DatabaseRow, colId: string): string => {
    if (colId === '__title__') return row.title;
    const col = db.columns.find((c) => c.id === colId);
    if (!col) return '';
    return resolveCellValue(row, col, db, allDatabases);
  };

  let list = rows.filter((row) => {
    if (q) {
      const inTitle = row.title.toLowerCase().includes(q);
      const inCells = db.columns.some((c) =>
        resolveCellValue(row, c, db, allDatabases).toLowerCase().includes(q)
      );
      if (!inTitle && !inCells) return false;
    }

    for (const rule of filters) {
      const actual = getValue(row, rule.columnId).trim();
      const target = rule.value.trim();
      const aLow = actual.toLowerCase();
      const tLow = target.toLowerCase();
      switch (rule.operator) {
        case 'contains':
          if (target && !aLow.includes(tLow)) return false;
          break;
        case 'not_contains':
          if (target && aLow.includes(tLow)) return false;
          break;
        case 'equals':
          if (target && aLow !== tLow) return false;
          break;
        case 'not_equals':
          if (target && aLow === tLow) return false;
          break;
        case 'gt': {
          const an = parseFloat(actual);
          const tn = parseFloat(target);
          if (!Number.isNaN(tn) && (Number.isNaN(an) || an <= tn)) return false;
          break;
        }
        case 'lt': {
          const an = parseFloat(actual);
          const tn = parseFloat(target);
          if (!Number.isNaN(tn) && (Number.isNaN(an) || an >= tn)) return false;
          break;
        }
        case 'is_empty':
          if (actual !== '' && actual !== 'false' && actual !== '—') return false;
          break;
        case 'is_not_empty':
          if (actual === '' || actual === 'false' || actual === '—') return false;
          break;
      }
    }

    return true;
  });

  if (sorts.length > 0) {
    list = [...list].sort((a, b) => {
      for (const s of sorts) {
        const va = getValue(a, s.columnId);
        const vb = getValue(b, s.columnId);
        const na = parseFloat(va);
        const nb = parseFloat(vb);
        let cmp = 0;
        if (!Number.isNaN(na) && !Number.isNaN(nb) && /^-?\d/.test(va) && /^-?\d/.test(vb)) {
          cmp = na - nb;
        } else {
          cmp = va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' });
        }
        if (cmp !== 0) return s.direction === 'asc' ? cmp : -cmp;
      }
      return 0;
    });
  }

  return list;
}
