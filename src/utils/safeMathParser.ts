/**
 * Safe recursive-descent mathematical expression evaluator for MathPlotBlock.
 * Replaces `new Function(...)` to completely eliminate arbitrary JS code execution.
 */

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  ln2: Math.LN2,
  ln10: Math.LN10,
  sqrt2: Math.SQRT2,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  log2: Math.log2,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
};

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();
  if (!s || s.length > 512) return null;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < s.length && /\d/.test(s[i + 1]))) {
      let end = i;
      let seenDot = false;
      let seenExp = false;
      while (end < s.length) {
        const c = s[end];
        if (c >= '0' && c <= '9') {
          end++;
        } else if (c === '.' && !seenDot && !seenExp) {
          seenDot = true;
          end++;
        } else if ((c === 'e' || c === 'E') && !seenExp) {
          seenExp = true;
          end++;
          if (end < s.length && (s[end] === '+' || s[end] === '-')) end++;
        } else {
          break;
        }
      }
      const num = Number(s.slice(i, end));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', value: num });
      i = end;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let end = i;
      while (end < s.length && /[a-zA-Z0-9_.]/.test(s[end])) end++;
      let ident = s.slice(i, end);
      if (ident.startsWith('Math.')) ident = ident.slice(5);
      tokens.push({ type: 'ident', value: ident });
      i = end;
      continue;
    }
    if (ch === '*' && s[i + 1] === '*') {
      tokens.push({ type: 'op', value: '^' });
      i += 2;
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication (e.g., 2x -> 2*x, 2sin(x) -> 2*sin(x), (x+1)(x-1) -> (x+1)*(x-1))
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const prev = expanded[expanded.length - 1];
    const curr = tokens[idx];
    if (
      prev &&
      ((prev.type === 'num' && (curr.type === 'ident' || curr.type === 'lparen')) ||
        (prev.type === 'rparen' &&
          (curr.type === 'num' || curr.type === 'ident' || curr.type === 'lparen')) ||
        (prev.type === 'ident' &&
          prev.value.toLowerCase() === 'x' &&
          (curr.type === 'lparen' || curr.type === 'ident')))
    ) {
      expanded.push({ type: 'op', value: '*' });
    }
    expanded.push(curr);
  }
  return expanded;
}

type EvalNode = (x: number) => number;

const MAX_MATH_EXPR_LEN = 2000;
const MAX_PARSE_DEPTH = 64;

export function compileSafeMathExpression(expr: string): ((x: number) => number) | null {
  if (!expr || expr.length > MAX_MATH_EXPR_LEN) return null;
  const tokens = tokenize(expr);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  let depth = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];
  const enter = () => {
    depth++;
    if (depth > MAX_PARSE_DEPTH) throw new Error('Expression nesting too deep');
  };
  const leave = () => {
    depth--;
  };

  function parseExpression(): EvalNode {
    enter();
    try {
      let left = parseTerm();
      while (true) {
        const tok = peek();
        if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
          consume();
          const right = parseTerm();
          const op = tok.value;
          const l = left;
          left = op === '+' ? (x) => l(x) + right(x) : (x) => l(x) - right(x);
        } else {
          break;
        }
      }
      return left;
    } finally {
      leave();
    }
  }

  function parseTerm(): EvalNode {
    let left = parseUnary();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '*' || tok.value === '/' || tok.value === '%')) {
        consume();
        const right = parseUnary();
        const op = tok.value;
        const l = left;
        if (op === '*') left = (x) => l(x) * right(x);
        else if (op === '/') left = (x) => l(x) / right(x);
        else left = (x) => l(x) % right(x);
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): EvalNode {
    enter();
    try {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const operand = parseUnary();
        return tok.value === '-' ? (x) => -operand(x) : operand;
      }
      return parsePower();
    } finally {
      leave();
    }
  }

  function parsePower(): EvalNode {
    const base = parsePrimary();
    const tok = peek();
    if (tok && tok.type === 'op' && tok.value === '^') {
      consume();
      const exp = parseUnary();
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  }

  function parsePrimary(): EvalNode {
    const tok = consume();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.type === 'num') {
      const val = tok.value;
      return () => val;
    }

    if (tok.type === 'ident') {
      const lower = tok.value.toLowerCase();
      if (lower === 'x') {
        return (x) => x;
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
        const c = CONSTANTS[lower];
        return () => c;
      }
      if (Object.prototype.hasOwnProperty.call(FUNCTIONS, lower)) {
        const fn = FUNCTIONS[lower];
        const next = consume();
        if (!next || next.type !== 'lparen') {
          throw new Error(`Expected '(' after function ${tok.value}`);
        }
        const args: EvalNode[] = [];
        if (peek()?.type !== 'rparen') {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        const close = consume();
        if (!close || close.type !== 'rparen') {
          throw new Error(`Missing ')' for function ${tok.value}`);
        }
        return (x) => fn(...args.map((a) => a(x)));
      }
      throw new Error(`Unknown identifier: ${tok.value}`);
    }

    if (tok.type === 'lparen') {
      const inner = parseExpression();
      const close = consume();
      if (!close || close.type !== 'rparen') {
        throw new Error("Missing closing ')'");
      }
      return inner;
    }

    throw new Error('Unexpected token');
  }

  try {
    const node = parseExpression();
    if (pos !== tokens.length) return null;
    // Smoke test
    node(0);
    return node;
  } catch {
    return null;
  }
}
