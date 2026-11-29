# Deployment guide

Deploy the Next.js app located in `frontend/` to Vercel or another Node.js host.

1. Configure Firebase Authentication with Email/Password enabled.
2. Create Firestore.
3. Configure environment variables listed in `frontend/.env.example` in your hosting provider.
4. Add the deployed domain under Firebase Authentication → Settings → Authorized domains.
5. Deploy `frontend` with `npm install`, `npm run build`, and `npm start` (or connect the repository to Vercel and set the project root to `frontend`).
6. Deploy the provided `firestore.rules`.
7. Promote the first registered account to `admin` in Firestore.
8. Import existing MongoDB data to Firestore before switching over production users.

Never expose or commit Firebase Admin private keys. The `FIREBASE_PRIVATE_KEY` must be stored as a server-side secret.
