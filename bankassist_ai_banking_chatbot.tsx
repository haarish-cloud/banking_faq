import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Landmark,
  Lock,
  Sun,
  Moon,
  RotateCcw,
  Wallet,
  Smartphone,
  Banknote,
  CreditCard,
  ArrowLeftRight,
  Plus,
  Mic,
  MicOff,
  Send,
  Code2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Table2,
  BarChart3,
  Bot,
  Sparkles,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

/* ============================================================================
   1. DATA MASKING UTILITIES
   ============================================================================ */

/**
 * Masks sensitive account or card numbers so only the last 4 digits are visible.
 * Example: "4532891033444821" -> "XXXX 4821"
 */
function maskAccountNumber(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const digitsOnly = str.replace(/\D/g, "");
  if (digitsOnly.length >= 8 && digitsOnly.length <= 19) {
    return `XXXX ${digitsOnly.slice(-4)}`;
  }
  return str;
}

/**
 * Scans plain text or SQL for long digit sequences (8-19 digits) and masks them.
 */
function maskSensitiveText(text) {
  if (!text) return "";
  return String(text).replace(/\b(?:\d[\s-]?){8,19}\b/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length >= 8) {
      return `XXXX ${digits.slice(-4)}`;
    }
    return match;
  });
}

/**
 * Checks whether a table column key represents sensitive banking information.
 */
function isSensitiveColumn(key) {
  const lower = key.toLowerCase();
  return (
    lower.includes("account") ||
    lower.includes("card") ||
    lower.includes("pan") ||
    lower.includes("iban")
  );
}

/* ============================================================================
   2. CHAT API CLIENT
   ============================================================================ */

async function sendMessage(text) {
  const isLocalHost = ["localhost", "127.0.0.1"].includes(
    window.location.hostname
  );
  const apiUrl = `${isLocalHost ? "http://localhost:3001" : ""}/api/chat`;
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error(`Chat API request failed (${response.status})`);
  }

  return response.json();
}

/* ============================================================================
   3. HEADER COMPONENT
   ============================================================================ */

function Header({ darkMode, setDarkMode, onResetChat, hasMessages }) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 sm:px-6 bg-[#0B2545] text-white shadow-md">
      {/* Left: Logo + Title + Secure Badge */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#13A89E] text-white shadow-sm">
          <Landmark className="w-5 h-5" />
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
              BankAssist
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#13A89E]/20 text-teal-200 border border-[#13A89E]/40">
              <Lock className="w-3 h-3" />
              Secure
            </span>
          </div>
          <span className="text-[11px] text-slate-300 hidden sm:inline mt-0.5">
            AI Banking Assistant &bull; Account XXXX 4821
          </span>
        </div>
      </div>

      {/* Right: New Chat + Theme Toggle */}
      <div className="flex items-center gap-2">
        {hasMessages && (
          <button
            type="button"
            onClick={onResetChat}
            title="New conversation"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setDarkMode((prev) => !prev)}
          aria-label="Toggle dark mode"
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
        >
          {darkMode ? (
            <Sun className="w-4 h-4 text-amber-300" />
          ) : (
            <Moon className="w-4 h-4 text-slate-200" />
          )}
        </button>
      </div>
    </header>
  );
}

/* ============================================================================
   4. SQL VIEWER COMPONENT (Syntax Highlighting + Copy + Masking)
   ============================================================================ */

const SQL_KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "AND",
  "OR",
  "ORDER",
  "BY",
  "GROUP",
  "LIMIT",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "ON",
  "AS",
  "DESC",
  "ASC",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "DATE_TRUNC",
  "CURRENT_DATE",
  "INTERVAL",
  "DISTINCT",
  "HAVING",
  "IN",
  "NOT",
]);

function highlightSql(sql) {
  const safeSql = maskSensitiveText(sql);
  const tokens = safeSql.split(/('[^']*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]+\b)/g);

  return tokens.map((token, idx) => {
    if (!token) return null;
    if (token.startsWith("'") && token.endsWith("'")) {
      return (
        <span key={idx} className="text-amber-300">
          {token}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      return (
        <span key={idx} className="text-purple-300">
          {token}
        </span>
      );
    }
    if (SQL_KEYWORDS.has(token.toUpperCase())) {
      return (
        <span key={idx} className="text-teal-300 font-semibold">
          {token}
        </span>
      );
    }
    return (
      <span key={idx} className="text-slate-100">
        {token}
      </span>
    );
  });
}

function SqlViewer({ sql, darkMode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!sql) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(maskSensitiveText(sql));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="mt-2.5">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
          darkMode
            ? "text-teal-300 bg-slate-700/70 hover:bg-slate-700"
            : "text-[#0B2545] bg-slate-100 hover:bg-slate-200"
        }`}
      >
        <Code2 className="w-3.5 h-3.5 text-[#13A89E]" />
        <span>{isOpen ? "Hide SQL" : "View SQL"}</span>
        {isOpen ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
      </button>

      {isOpen && (
        <div className="mt-2 rounded-xl overflow-hidden bg-[#0B192C] border border-slate-700 shadow-inner">
          <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/80 border-b border-slate-700/80">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Generated SQL
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-teal-400" />
                  <span className="text-teal-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3 text-xs font-mono leading-relaxed overflow-x-auto">
            <code>{highlightSql(sql)}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   5. ANSWER CARD COMPONENT (Table + Recharts Bar Chart Toggle)
   ============================================================================ */

function formatHeader(key) {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatCellValue(key, value) {
  if (value === null || value === undefined) return "—";
  if (isSensitiveColumn(key)) {
    return maskAccountNumber(value);
  }
  const lower = key.toLowerCase();
  if (
    typeof value === "number" &&
    (lower.includes("amount") ||
      lower.includes("balance") ||
      lower.includes("spent") ||
      lower.includes("emi"))
  ) {
    return `₹${value.toLocaleString("en-IN")}`;
  }
  return String(value);
}

function AnswerCard({ tableData, darkMode }) {
  const chartMeta = useMemo(() => {
    if (!Array.isArray(tableData) || tableData.length === 0) return null;
    const keys = Object.keys(tableData[0]);

    const labelKey =
      keys.find((k) =>
        [
          "category",
          "account_type",
          "loan_type",
          "merchant",
          "description",
          "atm_location",
        ].includes(k.toLowerCase())
      ) || keys.find((k) => typeof tableData[0][k] === "string");

    const valueKey = keys.find(
      (k) =>
        typeof tableData[0][k] === "number" &&
        !isSensitiveColumn(k) &&
        !k.toLowerCase().includes("count") &&
        !k.toLowerCase().includes("transactions")
    );

    if (!labelKey || !valueKey) return null;
    return { labelKey, valueKey };
  }, [tableData]);

  const defaultView =
    chartMeta && tableData.length >= 3 && Object.keys(tableData[0]).length <= 3
      ? "chart"
      : "table";
  const [view, setView] = useState(defaultView);

  if (!Array.isArray(tableData) || tableData.length === 0) return null;

  const columns = Object.keys(tableData[0]);

  return (
    <div
      className={`mt-3 rounded-xl border overflow-hidden ${
        darkMode
          ? "border-slate-700 bg-slate-900/50"
          : "border-slate-200 bg-slate-50/70"
      }`}
    >
      {/* Toolbar */}
      <div
        className={`flex items-center justify-between px-3 py-2 border-b ${
          darkMode
            ? "border-slate-700 bg-slate-800/80"
            : "border-slate-200 bg-white/80"
        }`}
      >
        <span
          className={`text-[11px] font-semibold uppercase tracking-wide ${
            darkMode ? "text-slate-400" : "text-slate-500"
          }`}
        >
          Query Results ({tableData.length})
        </span>

        {chartMeta && (
          <div
            className={`inline-flex rounded-lg p-0.5 ${
              darkMode ? "bg-slate-700" : "bg-slate-100"
            }`}
          >
            <button
              type="button"
              onClick={() => setView("table")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                view === "table"
                  ? darkMode
                    ? "bg-slate-800 text-teal-300 shadow-sm"
                    : "bg-white text-[#0B2545] shadow-sm"
                  : darkMode
                  ? "text-slate-300"
                  : "text-slate-500"
              }`}
            >
              <Table2 className="w-3 h-3" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setView("chart")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                view === "chart"
                  ? darkMode
                    ? "bg-slate-800 text-teal-300 shadow-sm"
                    : "bg-white text-[#0B2545] shadow-sm"
                  : darkMode
                  ? "text-slate-300"
                  : "text-slate-500"
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              Chart
            </button>
          </div>
        )}
      </div>

      {/* Table View */}
      {view === "table" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className={`border-b ${
                  darkMode
                    ? "border-slate-700 bg-slate-800/60 text-slate-300"
                    : "border-slate-200 bg-slate-100/70 text-slate-600"
                }`}
              >
                {columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-2 font-semibold whitespace-nowrap"
                  >
                    {formatHeader(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                darkMode ? "divide-slate-700/70" : "divide-slate-200/70"
              }`}
            >
              {tableData.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`transition-colors ${
                    darkMode ? "hover:bg-slate-800/40" : "hover:bg-slate-100/60"
                  }`}
                >
                  {columns.map((col) => {
                    const rawVal = row[col];
                    const formatted = formatCellValue(col, rawVal);

                    if (col.toLowerCase() === "status") {
                      const isFailed = String(rawVal).toUpperCase() === "FAILED";
                      return (
                        <td key={col} className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isFailed
                                ? darkMode
                                  ? "bg-red-900/40 text-red-300"
                                  : "bg-red-100 text-red-700"
                                : darkMode
                                ? "bg-emerald-900/40 text-emerald-300"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {formatted}
                          </span>
                        </td>
                      );
                    }

                    return (
                      <td
                        key={col}
                        className={`px-3 py-2 whitespace-nowrap ${
                          darkMode ? "text-slate-200" : "text-slate-700"
                        }`}
                      >
                        {formatted}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Bar Chart View using Recharts */
        <div className="p-3 h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={tableData}
              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#94a3b8"
                opacity={0.25}
              />
              <XAxis
                dataKey={chartMeta.labelKey}
                tick={{ fontSize: 11, fill: darkMode ? "#94a3b8" : "#64748b" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: darkMode ? "#94a3b8" : "#64748b" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) =>
                  `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                }
              />
              <Tooltip
                formatter={(val) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  formatHeader(chartMeta.valueKey),
                ]}
                contentStyle={{
                  backgroundColor: "#0B2545",
                  border: "none",
                  borderRadius: "10px",
                  color: "#fff",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey={chartMeta.valueKey}
                fill="#13A89E"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   6. MESSAGE BUBBLE COMPONENT (Word-by-Word Streaming + Follow-Ups)
   ============================================================================ */

function MessageBubble({ message, onFollowUpClick, darkMode }) {
  const isUser = message.role === "user";
  const maskedText = maskSensitiveText(message.text);

  const [displayedText, setDisplayedText] = useState(
    message.isNew && !isUser ? "" : maskedText
  );
  const [isDoneStreaming, setIsDoneStreaming] = useState(
    !message.isNew || isUser
  );

  useEffect(() => {
    if (!message.isNew || isUser) {
      setDisplayedText(maskedText);
      setIsDoneStreaming(true);
      return;
    }

    const words = maskedText.split(" ");
    let index = 0;
    setDisplayedText("");
    setIsDoneStreaming(false);

    const interval = setInterval(() => {
      index += 1;
      setDisplayedText(words.slice(0, index).join(" "));
      if (index >= words.length) {
        clearInterval(interval);
        setIsDoneStreaming(true);
      }
    }, 28);

    return () => clearInterval(interval);
  }, [maskedText, message.isNew, isUser]);

  // User message (right-aligned)
  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className={`max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-white text-sm shadow-sm leading-relaxed ${
            darkMode ? "bg-[#13A89E]" : "bg-[#0B2545]"
          }`}
        >
          {maskedText}
        </div>
      </div>
    );
  }

  // Bot message (left-aligned with avatar)
  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0B2545] text-teal-300 shadow-sm shrink-0 mt-0.5">
        <Bot className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0 max-w-[92%] sm:max-w-[85%]">
        <div
          className={`rounded-2xl rounded-tl-sm px-4 py-3 border shadow-sm ${
            darkMode
              ? "bg-slate-800 border-slate-700"
              : "bg-white border-slate-200/80"
          }`}
        >
          <p
            className={`text-sm leading-relaxed ${
              darkMode ? "text-slate-100" : "text-slate-800"
            }`}
          >
            {displayedText}
            {!isDoneStreaming && (
              <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-[#13A89E] animate-pulse" />
            )}
          </p>

          {isDoneStreaming && (
            <>
              <AnswerCard tableData={message.tableData} darkMode={darkMode} />
              <SqlViewer sql={message.sql} darkMode={darkMode} />
            </>
          )}
        </div>

        {/* Follow-up Suggestion Buttons */}
        {isDoneStreaming && message.followUps?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {message.followUps.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onFollowUpClick(suggestion)}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border border-[#13A89E]/40 hover:bg-[#13A89E] hover:text-white shadow-sm transition-all active:scale-95 ${
                  darkMode
                    ? "bg-slate-800 text-teal-300"
                    : "bg-white text-[#0B2545]"
                }`}
              >
                <Sparkles className="w-3 h-3 opacity-80" />
                <span>{suggestion}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   7. CHAT WINDOW COMPONENT (Welcome Screen + Message List + Typing Indicator)
   ============================================================================ */

const WELCOME_CARDS = [
  {
    icon: AlertCircle,
    title: "Failed UPI Payments",
    question: "Why did my UPI transaction fail?",
  },
  {
    icon: CreditCard,
    title: "Card Spending Breakdown",
    question: "Show my credit card spending by category this month.",
  },
  {
    icon: Wallet,
    title: "Account Balances",
    question: "What is the available balance across my accounts?",
  },
  {
    icon: ArrowLeftRight,
    title: "Recent Transfers",
    question: "List my recent NEFT and IMPS fund transfers.",
  },
];

function ChatWindow({ messages, isLoading, onSend, darkMode }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <main className="flex-1 overflow-y-auto px-3 sm:px-4 py-5">
      <div className="w-full max-w-3xl mx-auto space-y-5">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center pt-6 sm:pt-12 pb-4">
            <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0B2545] text-teal-300 shadow-lg mb-4">
              <Bot className="w-7 h-7" />
            </div>

            <h2
              className={`text-xl sm:text-2xl font-bold ${
                darkMode ? "text-white" : "text-[#0B2545]"
              }`}
            >
              Welcome to BankAssist
            </h2>
            <p
              className={`text-sm max-w-md mt-2 ${
                darkMode ? "text-slate-400" : "text-slate-600"
              }`}
            >
              Ask questions about your transactions, UPI, cards, or loans in
              plain English. I translate them into secure SQL queries instantly.
            </p>

            <div
              className={`inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full text-xs font-medium border ${
                darkMode
                  ? "bg-teal-900/30 text-teal-300 border-teal-800"
                  : "bg-teal-50 text-[#0E857D] border-teal-200"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Linked Account: XXXX 4821 &bull; End-to-End Encrypted</span>
            </div>

            {/* 4 Example Question Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-7 text-left">
              {WELCOME_CARDS.map(({ icon: Icon, title, question }) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => onSend(question)}
                  className={`group p-4 rounded-2xl border shadow-sm hover:shadow-md transition-all text-left hover:border-[#13A89E] ${
                    darkMode
                      ? "bg-slate-800 border-slate-700"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <div
                      className={`p-1.5 rounded-lg text-[#13A89E] ${
                        darkMode ? "bg-teal-900/40" : "bg-teal-50"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-xs font-semibold group-hover:text-[#13A89E] transition-colors ${
                        darkMode ? "text-slate-100" : "text-[#0B2545]"
                      }`}
                    >
                      {title}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    &ldquo;{question}&rdquo;
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onFollowUpClick={onSend}
              darkMode={darkMode}
            />
          ))
        )}

        {/* Typing / Querying Indicator */}
        {isLoading && (
          <div className="flex items-start gap-2.5 sm:gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0B2545] text-teal-300 shadow-sm shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div
              className={`rounded-2xl rounded-tl-sm px-4 py-3 border shadow-sm ${
                darkMode
                  ? "bg-slate-800 border-slate-700"
                  : "bg-white border-slate-200/80"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#13A89E] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 rounded-full bg-[#13A89E] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-[#13A89E] animate-bounce" />
                </div>
                <span
                  className={`text-xs ${
                    darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Generating SQL &amp; fetching data...
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </main>
  );
}

/* ============================================================================
   8. CATEGORY CHIPS COMPONENT
   ============================================================================ */

const CATEGORIES = [
  {
    label: "Account",
    icon: Wallet,
    sample: "What is the available balance across my accounts?",
  },
  {
    label: "UPI",
    icon: Smartphone,
    sample: "Why did my UPI transaction fail?",
  },
  {
    label: "ATM",
    icon: Banknote,
    sample: "Show my recent ATM cash withdrawals this month.",
  },
  {
    label: "Loans",
    icon: Landmark,
    sample: "What is my remaining loan balance and next EMI date?",
  },
  {
    label: "Cards",
    icon: CreditCard,
    sample: "Show my credit card spending by category this month.",
  },
  {
    label: "Fund Transfer",
    icon: ArrowLeftRight,
    sample: "List my recent NEFT and IMPS fund transfers.",
  },
];

function CategoryChips({ onSelectCategory, darkMode }) {
  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-4 pt-2 pb-1">
      <div className="flex items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATEGORIES.map(({ label, icon: Icon, sample }) => (
          <button
            key={label}
            type="button"
            onClick={() => onSelectCategory(sample)}
            className={`flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border shadow-sm transition-all active:scale-95 hover:border-[#13A89E] ${
              darkMode
                ? "bg-slate-800 text-slate-200 border-slate-700 hover:text-teal-300"
                : "bg-white text-[#0B2545] border-slate-200 hover:text-[#13A89E]"
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-[#13A89E]" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   9. INPUT BAR COMPONENT ("+" Quick Prompts, Mic, Send)
   ============================================================================ */

function InputBar({ input, setInput, onSend, isLoading, darkMode }) {
  const [isListening, setIsListening] = useState(false);
  const [showQuickMenu, setShowQuickMenu] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput("");
  };

  const handleMicClick = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setInput("Show my recent transactions");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };
    recognition.start();
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-4 pb-3 pt-1 relative">
      {/* Quick-action popover for "+" button */}
      {showQuickMenu && (
        <div
          className={`absolute bottom-16 left-4 z-30 w-60 rounded-xl border shadow-lg p-1.5 text-xs ${
            darkMode
              ? "bg-slate-800 border-slate-700"
              : "bg-white border-slate-200"
          }`}
        >
          {[
            "Show failed transactions only",
            "What is my account balance?",
            "Show my credit card spending",
            "What is my remaining loan balance?",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                setInput(prompt);
                setShowQuickMenu(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                darkMode
                  ? "text-slate-200 hover:bg-slate-700"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 rounded-full border shadow-md px-2 py-1.5 focus-within:ring-2 focus-within:ring-[#13A89E]/50 focus-within:border-[#13A89E] transition-all ${
          darkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-slate-200"
        }`}
      >
        {/* Left "+" button */}
        <button
          type="button"
          onClick={() => setShowQuickMenu((prev) => !prev)}
          aria-label="Quick prompts"
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
            darkMode
              ? "text-slate-300 hover:bg-slate-700"
              : "text-slate-500 hover:bg-slate-100"
          }`}
        >
          <Plus
            className={`w-5 h-5 transition-transform ${
              showQuickMenu ? "rotate-45" : ""
            }`}
          />
        </button>

        {/* Rounded text input */}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your accounts, UPI, cards, or loans..."
          disabled={isLoading}
          className={`flex-1 bg-transparent text-sm focus:outline-none px-1 ${
            darkMode
              ? "text-slate-100 placeholder-slate-500"
              : "text-slate-800 placeholder-slate-400"
          }`}
        />

        {/* Right Mic button */}
        <button
          type="button"
          onClick={handleMicClick}
          aria-label="Voice input"
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
            isListening
              ? "bg-red-100 text-red-600 animate-pulse"
              : darkMode
              ? "text-slate-300 hover:bg-slate-700"
              : "text-slate-500 hover:bg-slate-100"
          }`}
        >
          {isListening ? (
            <MicOff className="w-4 h-4" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        {/* Right Send button */}
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
          className="flex items-center justify-center w-9 h-9 rounded-full bg-[#13A89E] hover:bg-[#0E857D] disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-sm transition-all active:scale-95 shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      <p
        className={`text-[11px] text-center mt-1.5 ${
          darkMode ? "text-slate-500" : "text-slate-400"
        }`}
      >
        BankAssist masks sensitive account numbers automatically &bull;
        Read-only SQL access
      </p>
    </div>
  );
}

/* ============================================================================
   10. MAIN APP COMPONENT
   ============================================================================ */

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const handleSend = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const response = await sendMessage(trimmed);
      const botMsg = {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: response.answer,
        sql: response.sql,
        tableData: response.tableData,
        followUps: response.followUps,
        isNew: true,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      console.error("BankAssist chat request failed:", error);
      const errMsg = {
        id: `err-${Date.now()}`,
        role: "bot",
        text: "Sorry, I couldn't process that banking query right now. Please try again.",
        sql: null,
        tableData: [],
        followUps: ["What is my account balance?"],
        isNew: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectCategory = (sampleQuestion) => {
    setInput(sampleQuestion);
  };

  const handleResetChat = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <div
      className={`flex flex-col h-screen w-full transition-colors ${
        darkMode ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      <Header
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onResetChat={handleResetChat}
        hasMessages={messages.length > 0}
      />

      <ChatWindow
        messages={messages}
        isLoading={isLoading}
        onSend={handleSend}
        darkMode={darkMode}
      />

      <footer
        className={`shrink-0 backdrop-blur border-t ${
          darkMode
            ? "bg-slate-900/95 border-slate-800"
            : "bg-slate-50/95 border-slate-200/70"
        }`}
      >
        <CategoryChips
          onSelectCategory={handleSelectCategory}
          darkMode={darkMode}
        />
        <InputBar
          input={input}
          setInput={setInput}
          onSend={handleSend}
          isLoading={isLoading}
          darkMode={darkMode}
        />
      </footer>
    </div>
  );
}