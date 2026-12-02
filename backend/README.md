# Fluento Backend

Node.js + Express + MongoDB (Mongoose) + Socket.IO API for the Fluento English-speaking platform.

## Stack and versions
| Package | Version | Purpose |
|---|---|---|
| Node.js | 18.18+ (20 LTS recommended) | runtime (uses built-in `fetch`) |
| express | ^4.21 | HTTP server |
| mongoose | ^8.8 | MongoDB models |
| jsonwebtoken / bcryptjs | ^9 / ^2.4 | auth tokens / password hashing |
| socket.io | ^4.8 | real-time rooms, debates, notifications, WebRTC signalling |
| multer | ^1.4.5-lts.1 | file uploads (memory storage + magic-byte check) |
| cloudinary | ^2.5 | optional audio/avatar storage |
| zod | ^3.23 | input validation |
| helmet, cors, express-rate-limit | ^8, ^2.8, ^7 | security |
| nodemailer | ^6.9 | SMTP email (Resend is called through its REST API) |
| google-auth-library | ^9.15 | Google sign-in token verification |
| jest, supertest, mongodb-memory-server, socket.io-client | dev | tests |

## Run
```bash
cp .env.example .env      # then edit it (see root README)
npm install
npm run seed              # optional: sample topics  (npm run seed -- --demo  adds demo users)
npm run dev               # http://localhost:5000/api/health
npm test                  # needs internet the first time (downloads an in-memory MongoDB)
```

## Folder structure
```
src/
  config/       env.js, db.js
  controllers/  auth, user, practice, topic, room, debate, interview, friend, leaderboard, dashboard, notification
  middleware/   auth (JWT), validate (zod), upload (multer + magic bytes), rateLimit, sanitize, errorHandler
  models/       User, PracticeSession, GroupRoom, Debate, Friend, Achievement, Notification, InterviewSession, XpEvent, Topic
  routes/       one router per feature
  services/     gemini, analysis (prompts + validation + measured metrics), storage (local/Cloudinary), email, xp, notification, room, token
  sockets/      index (JWT handshake), roomSocket (rooms + WebRTC signalling), debateSocket, roomState (in-memory)
  utils/, validators/
  app.js, server.js
uploads/        local audio/avatars when Cloudinary is not configured (git-ignored)
scripts/seed.js
tests/          Jest + Supertest suites
```

## API overview (all under `/api`, JSON, `Authorization: Bearer <token>`)
| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/register, /login, /logout, /forgot-password, /reset-password, /verify-email, /resend-verification, /google` · `GET /auth/me` · `PATCH /auth/password` |
| Profile | `PATCH /users/me, /users/me/settings` · `POST/DELETE /users/me/avatar` · `GET /users/:id` |
| Topics | `GET /topics/random?kind=speaking\|debate&category=` · `GET /topics` · `POST /topics` (admin) |
| Practice | `POST /practice/upload` (multipart `audio`, `topic`, `category`, `durationSeconds`) · `POST /practice/analyze {sessionId}` · `GET /practice/history` · `GET /practice/latest-analysis` · `GET /practice/:id` · `GET /practice/:id/audio` · `DELETE /practice/:id` |
| Rooms | `GET/POST /rooms` · `POST /rooms/join` · `GET /rooms/ice-config` · `GET /rooms/:code` · `POST /rooms/:code/invite, /leave, /end` |
| Debates | `GET /debates, /debates/open` · `POST /debates` · `GET /debates/:id` · `POST /debates/:id/join, /invite, /start, /arguments, /end` |
| Interviews | `GET /interviews` · `POST /interviews/questions` · `POST /interviews` · `POST /interviews/:id/answer, /finish` · `GET /interviews/:id` · `GET /interviews/:id/answers/:i/audio` · `DELETE /interviews/:id` |
| Friends | `GET /friends, /friends/requests, /friends/search?q=, /friends/invite-link` · `POST /friends/request` · `POST /friends/requests/:id/accept\|reject` · `DELETE /friends/requests/:id` · `DELETE /friends/:userId` |
| Leaderboard | `GET /leaderboard?scope=global\|weekly\|friends` |
| Dashboard | `GET /dashboard` · `GET /dashboard/progress` |
| Notifications | `GET /notifications` · `PATCH /notifications/:id/read` · `POST /notifications/read-all` |

Errors always look like `{ "success": false, "error": { "code": "...", "message": "..." } }`.

## Socket.IO events
Connect with `io(SERVER_URL, { auth: { token } })` (same JWT as REST).
* Server → client: `notification`, `presence`.
* Rooms (client → server): `room:join {code}` (ack), `room:leave`, `room:mute`, `room:raise-hand`, `room:start`, `room:next-turn {userId?}`, `room:mute-peer`, `room:kick`, `room:end`, and WebRTC `webrtc:offer|answer|ice {to, sdp|candidate}`.
* Rooms (server → client): `room:user-joined`, `room:user-left`, `room:peer-muted`, `room:started`, `room:turn`, `room:hand`, `room:force-mute`, `room:kicked`, `room:ended`, `room:members-changed`, relayed `webrtc:*`.
* Debates: `debate:join {id}` then server pushes `debate:updated|started|argument|ended|presence`.

## How the AI analysis works (and what is measured vs estimated)
1. The server sends the audio (inline) to the Gemini `generateContent` REST endpoint with the server-side `GEMINI_API_KEY` and asks for strict JSON.
2. WebM/MP4 recordings are converted to WAV with `ffmpeg` when it is installed (Gemini's documented audio formats are WAV, MP3, AIFF, AAC, OGG, FLAC). Without ffmpeg the original file is sent and the provider may reject it - the API then returns an honest error.
3. The JSON is validated with zod and scores are clamped to 0-100. Invalid output is **never saved**; the session is marked `failed` and can be retried.
4. **Measured** (computed by the server from transcript + recording length): words per minute, filler words, repeated words, duration.
   **Estimated** (AI model judgement from audio): fluency, grammar, pronunciation, vocabulary, confidence and the weighted overall score (25/20/20/15/20). Pronunciation is *not* a phonetic measurement. The API response includes a `scoreBasis` block stating this.
5. No key -> HTTP 503 `AI_NOT_CONFIGURED`. `AI_DEMO_MODE=true` returns results explicitly flagged `isDemo` (shown in red in the UI).

Verify the model name against the current Gemini docs (https://ai.google.dev/gemini-api/docs/models) and set `GEMINI_MODEL` in `.env`.

## Limitations
* Room state (who is online, speaking turns) is held in memory: run **one** server instance, or add the Socket.IO Redis adapter and move `roomState` to Redis.
* WebRTC uses a peer-to-peer **mesh**: each person sends audio to every other person, so it suits about 2-8 people. For bigger groups use an SFU (LiveKit, mediasoup).
* XP/minutes already awarded are not rolled back when a recording is deleted.
