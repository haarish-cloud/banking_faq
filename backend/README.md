# BankAssist demo API

This API serves the chatbot's existing sample responses. It uses fictional demo
fixtures only: it does not authenticate users, connect to a bank, run the
displayed SQL, or perform transactions. Do not connect real banking data to
this demo endpoint.

## Run

```powershell
cd backend
npm.cmd start
```

The API listens on `127.0.0.1:3001` by default. Set `PORT` to change the port
and `HOST` to change the bind address (for example, `0.0.0.0` in a container).
If running the frontend locally on a different API port, update the local API
URL in `bankassist_ai_banking_chatbot.tsx`. For production, route `/api` from
the frontend origin to this API; if using separate origins, also set
`CORS_ORIGIN` to the exact comma-separated frontend origins and configure the
frontend API URL accordingly. The chat endpoint is `POST /api/chat` with a
JSON body such as:

```json
{ "text": "What is my account balance?" }
```

It returns `{ "answer", "sql", "tableData", "followUps" }`. The health check is
`GET /health`.
