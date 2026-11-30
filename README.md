# School Management System — Next.js + Firebase

The project has been migrated from the uploaded React + Express + MongoDB + JWT stack to Next.js App Router with Firebase Authentication, Firebase Admin SDK and Cloud Firestore.

**Application source:** `frontend/`

Follow `frontend/README.md` for setup, environment variables, first-admin provisioning, Firestore data model and deployment.

## Run locally
```bash
cd frontend
npm install
cp .env.example .env.local
# Add Firebase Web SDK and Firebase Admin service-account credentials to .env.local
npm run dev
```
Open http://localhost:3000.

Public signup creates a student account only. Promote the first account to `admin` by updating its `users/{uid}` document in Firestore. Privileged roles cannot be selected by public users.

## TypeScript
The whole app is written in TypeScript (`.ts` / `.tsx`, strict mode). Shared data types live in `lib/types.ts`.

```bash
npm run typecheck                          # type-check the project (tsc --noEmit)
npm run set-role -- name@gmail.com admin   # give an existing login a role (admin | teacher | student | parent)
```

## Important
Existing MongoDB records are not automatically migrated. Export/import your existing records to the Firestore collections described in `frontend/README.md` before production cutover.
