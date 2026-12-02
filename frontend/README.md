# Fluento Frontend

React 18 + Vite 5 UI (glassmorphism, light/dark theme) connected to the Fluento backend.

```powershell
copy .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                # http://localhost:5173
npm run build              # production build in dist/
```

* `src/services/api.js` - central Axios client (JWT header, error normalisation, 401 handling)
* `src/services/index.js` - one function per backend endpoint
* `src/services/socket.js` - authenticated Socket.IO client
* `src/hooks/useRoomCall.js` - Socket.IO + WebRTC mesh audio for group rooms
* `src/hooks/useRecorder.js` - MediaRecorder + live waveform
* `src/context/` - Theme (persisted), Auth (JWT), Toast, Realtime (notifications)

All dashboard, progress, leaderboard, friends and history data comes from the API. The only static data are UI labels in `src/data/constants.js` and marketing text on the landing page.
Full setup instructions are in the root README.
