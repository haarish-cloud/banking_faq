const { createServer } = require("node:http");

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY_BYTES = 8 * 1024;
const configuredOrigins = process.env.CORS_ORIGIN
  ? new Set(
      process.env.CORS_ORIGIN.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    )
  : null;

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isAllowedOrigin(origin, request) {
  if (!origin) return true;
  if (configuredOrigins) return configuredOrigins.has(origin);

  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.host === request.headers.host) return true;

  return (
    parsedOrigin.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(parsedOrigin.hostname)
  );
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw createHttpError(413, "Request body is too large.");
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw createHttpError(400, "Request body must be valid JSON.");
  }
}

function getChatResponse(text) {
  const query = text.toLowerCase();

  if (query.includes("upi") || query.includes("fail")) {
    return {
      answer:
        "You had 2 failed UPI transactions in the last 7 days on account 100928374821, primarily due to beneficiary bank timeout and daily limit breach.",
      sql: `SELECT
  txn_id,
  txn_date,
  account_number,
  merchant,
  amount,
  status,
  failure_reason
FROM upi_transactions
WHERE user_id = 'USR_9041'
  AND status = 'FAILED'
  AND txn_date >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY txn_date DESC
LIMIT 5;`,
      tableData: [
        {
          txn_id: "UPI99281",
          txn_date: "2026-12-18",
          account_number: "100928374821",
          merchant: "Swiggy Instamart",
          amount: 1450,
          status: "FAILED",
          failure_reason: "Beneficiary bank timeout",
        },
        {
          txn_id: "UPI99104",
          txn_date: "2026-12-15",
          account_number: "100928374821",
          merchant: "Flipkart Pay",
          amount: 24999,
          status: "FAILED",
          failure_reason: "UPI daily limit exceeded",
        },
      ],
      followUps: [
        "Show all UPI transactions this week",
        "Check if refunds were initiated",
        "What is my current UPI daily limit?",
      ],
    };
  }

  if (
    query.includes("card") ||
    query.includes("spend") ||
    query.includes("compare") ||
    query.includes("month")
  ) {
    return {
      answer:
        "Your total credit card spending this month on card 4532891033447392 is ₹42,650 across 5 categories, with Travel and Dining leading.",
      sql: `SELECT
  category,
  COUNT(*) AS transactions,
  SUM(amount) AS total_spent
FROM card_transactions
WHERE card_number = '4532891033447392'
  AND DATE_TRUNC('month', txn_date) = DATE_TRUNC('month', CURRENT_DATE)
GROUP BY category
ORDER BY total_spent DESC;`,
      tableData: [
        { category: "Travel", transactions: 4, total_spent: 16400 },
        { category: "Dining", transactions: 11, total_spent: 11200 },
        { category: "Groceries", transactions: 8, total_spent: 7850 },
        { category: "Utilities", transactions: 3, total_spent: 4200 },
        { category: "Shopping", transactions: 2, total_spent: 3000 },
      ],
      followUps: [
        "Compare with last month",
        "Show my largest card transaction",
        "When is my credit card bill due?",
      ],
    };
  }

  if (query.includes("balance") || query.includes("account")) {
    return {
      answer:
        "Your combined balance across 2 active accounts is ₹3,48,920 as of today.",
      sql: `SELECT
  account_type,
  account_number,
  branch,
  available_balance
FROM accounts
WHERE customer_id = 'CUST_4821'
  AND status = 'ACTIVE'
ORDER BY available_balance DESC;`,
      tableData: [
        {
          account_type: "Savings",
          account_number: "100928374821",
          branch: "Chennai Main",
          available_balance: 264500,
        },
        {
          account_type: "Salary",
          account_number: "100928379104",
          branch: "OMR Tech Park",
          available_balance: 84420,
        },
      ],
      followUps: [
        "Show last 5 transactions",
        "Show monthly interest earned",
        "Show my credit card spending",
      ],
    };
  }

  if (
    query.includes("atm") ||
    query.includes("cash") ||
    query.includes("withdraw")
  ) {
    return {
      answer:
        "You made 3 ATM cash withdrawals totaling ₹18,000 this month from account 100928374821.",
      sql: `SELECT
  txn_date,
  account_number,
  atm_location,
  amount,
  status
FROM atm_withdrawals
WHERE account_number = '100928374821'
  AND DATE_TRUNC('month', txn_date) = DATE_TRUNC('month', CURRENT_DATE)
ORDER BY txn_date DESC;`,
      tableData: [
        {
          txn_date: "2026-12-16",
          account_number: "100928374821",
          atm_location: "Adyar Branch ATM",
          amount: 10000,
          status: "SUCCESS",
        },
        {
          txn_date: "2026-12-09",
          account_number: "100928374821",
          atm_location: "Velachery Mall ATM",
          amount: 5000,
          status: "SUCCESS",
        },
        {
          txn_date: "2026-12-02",
          account_number: "100928374821",
          atm_location: "T. Nagar ATM",
          amount: 3000,
          status: "SUCCESS",
        },
      ],
      followUps: [
        "How many free ATM withdrawals are left?",
        "Show failed transactions only",
        "Compare with last month",
      ],
    };
  }

  if (query.includes("loan") || query.includes("emi")) {
    return {
      answer:
        "You have 2 active loans with a combined monthly EMI of ₹44,200; your next payment is due on Jan 5, 2027.",
      sql: `SELECT
  loan_type,
  loan_account,
  outstanding_balance,
  monthly_emi,
  next_due_date
FROM loans
WHERE customer_id = 'CUST_4821'
  AND status = 'ACTIVE';`,
      tableData: [
        {
          loan_type: "Home Loan",
          loan_account: "990011223344",
          outstanding_balance: 2850000,
          monthly_emi: 31500,
          next_due_date: "2027-01-05",
        },
        {
          loan_type: "Car Loan",
          loan_account: "990011228871",
          outstanding_balance: 340000,
          monthly_emi: 12700,
          next_due_date: "2027-01-05",
        },
      ],
      followUps: [
        "Show interest rate for my Home Loan",
        "What is my account balance?",
        "Show past 3 EMI payments",
      ],
    };
  }

  return {
    answer:
      "Here are your 4 most recent transactions and fund transfers linked to account 100928374821.",
    sql: `SELECT
  txn_date,
  account_number,
  description,
  mode,
  amount,
  status
FROM transactions
WHERE account_number = '100928374821'
ORDER BY txn_date DESC
LIMIT 4;`,
    tableData: [
      {
        txn_date: "2026-12-18",
        account_number: "100928374821",
        description: "Rent Transfer - A. Kumar",
        mode: "IMPS",
        amount: 22000,
        status: "SUCCESS",
      },
      {
        txn_date: "2026-12-17",
        account_number: "100928374821",
        description: "Amazon India",
        mode: "UPI",
        amount: 3499,
        status: "SUCCESS",
      },
      {
        txn_date: "2026-12-15",
        account_number: "100928374821",
        description: "Flipkart Pay",
        mode: "UPI",
        amount: 24999,
        status: "FAILED",
      },
      {
        txn_date: "2026-12-12",
        account_number: "100928374821",
        description: "Electricity Bill",
        mode: "NEFT",
        amount: 4200,
        status: "SUCCESS",
      },
    ],
    followUps: [
      "Show failed transactions only",
      "Compare with last month",
      "Show my credit card spending",
    ],
  };
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(payload));
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (!isAllowedOrigin(origin, request)) {
    sendJson(response, 403, { error: "Origin is not allowed." });
    return;
  }

  if (origin) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
  }

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
    });
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === "/health" && request.method === "GET") {
    sendJson(response, 200, { status: "ok" });
    return;
  }

  if (url.pathname !== "/api/chat") {
    sendJson(response, 404, { error: "Route not found." });
    return;
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST, OPTIONS");
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  const contentType = request.headers["content-type"] || "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    sendJson(response, 415, { error: "Content-Type must be application/json." });
    return;
  }

  try {
    const body = await readJsonBody(request);
    if (
      !body ||
      typeof body.text !== "string" ||
      body.text.trim().length === 0 ||
      body.text.trim().length > 500
    ) {
      sendJson(response, 400, {
        error: "text must be a non-empty string of at most 500 characters.",
      });
      return;
    }

    sendJson(response, 200, getChatResponse(body.text.trim()));
  } catch (error) {
    const statusCode = Number.isInteger(error.statusCode)
      ? error.statusCode
      : 500;
    if (statusCode === 500) {
      console.error("Chat API request failed:", error);
    }
    sendJson(response, statusCode, {
      error:
        statusCode === 500 ? "Unable to process the chat request." : error.message,
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`BankAssist demo API listening on http://${HOST}:${PORT}`);
});
