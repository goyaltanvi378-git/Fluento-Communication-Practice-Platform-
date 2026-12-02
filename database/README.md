# Fluento database setup

Starter data for MongoDB. The backend works even without it (it falls back to built-in topics), but seeding lets you add or edit topics in the database.

## Option A - from the backend (topics + optional demo users)
```powershell
cd backend
npm install
npm run seed             # 24 speaking topics + 10 debate motions
npm run seed -- --demo   # + 4 demo users (password: Demo1234) - development only
```

## Option B - standalone (topics only, no backend code required)
```powershell
cd database
copy .env.example .env   # set MONGODB_URI
npm install
npm run seed
```
Files: `topics.json` (all sample topics), `achievements.json` (badge catalogue the app uses - achievements themselves are created automatically per user when earned), `seed-topics.js`.
Both seeds are idempotent (no duplicates when run twice).
