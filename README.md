# AutoVault AI — Real-Time Automotive Parts & Immutable Audit System

Production-ready React + TypeScript + Vite + Firebase + Netlify Functions codebase.

## Key Features
1. **Real-Time Firebase Integration**:
   - Firebase Authentication (Google Sign-In & Email/Password).
   - Automatic first-user Admin promotion (`role: 'ADMIN'`, `status: 'ACTIVE'`), while subsequent registrations enter `PENDING` status until approved by an Admin.
   - Real-time `onSnapshot` listeners for Vehicles, Inventory, Audit Logs, and User Governance.
2. **AI Live Web Search & Supplier Ranking (`/api/search-parts`)**:
   - Powered by Netlify Functions + `@google/genai` with Google Search Grounding.
   - Fetches real part numbers, specifications, supplier contact details (phone, address, website/hours), and estimates distance from the user's GPS coordinates or chosen city.
   - Automatically boosts previously trusted suppliers (`previousPurchaseCount > 0`) and sorts supplier options by **Previous Purchase History + Nearest Distance**.
3. **Immutable Append-Only Audit Trail**:
   - Uses Firestore `writeBatch` so every vehicle addition/removal, inventory selection, purchase, usage update, and user approval writes a permanent record to `audit_logs`.

## Setup & Deployment Instructions
1. **Configure Environment Variables**:
   - Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (`VITE_FIREBASE_*`).
2. **Deploy Firestore Security Rules**:
   - Copy the contents of `firestore.rules` into your Firebase Console -> Firestore Database -> Rules.
   - Enable **Google** and **Email/Password** providers in Firebase Console -> Authentication -> Sign-in method.
3. **Push to GitHub & Deploy on Netlify**:
   - Push this repository to GitHub.
   - Import the repo into Netlify.
   - In **Netlify Site Settings -> Environment Variables**, add all `VITE_FIREBASE_*` keys plus `GEMINI_API_KEY`.
