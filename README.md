# /// SUI LAUNDROMAT

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/buggzeth/sui-wallet-cleanup)

**Sui Laundromat** is a mobile-first dApp designed to detect, flag, and burn spam NFTs on the Sui Network. The application combines advanced on-chain scanning with a community-driven reputation system, creating a persistent trust layer that helps users clean their wallets with confidence.

## ⚡ Key Features

*   **Deep Object Scanning:** Utilizes GraphQL to scan beyond surface-level objects, penetrating into Kiosks and nested dynamic fields.
*   **Community Reputation:** A voting system where users can "Verify" legitimate collections or "Flag" scams.
*   **Gasless Voting:** Users sign personal messages off-chain to cast votes without incurring network fees.
*   **Bulk Burn:** Users can select multiple spam assets and burn them (transfer to `0x0`) in a single transaction.
*   **Ranking System:** An infinite-scrolling leaderboard serving as a source of truth for collection safety.

---

## 🏗 Architecture

The application is built on the **Next.js 14 App Router** and leverages the **Mysten dApp Kit** for wallet integration.

### Frontend
*   **State Management:** React Query.
*   **Data Fetching:** Custom `sui-graphql.ts` client.

### Backend
*   **Database:** PostgreSQL stores reputation data (Collections and Votes).
*   **API:** Next.js API Routes handle signature verification.
*   **RPC:** Custom Postgres functions manage atomic score updates.

---

## 🔍 The Scanning Engine

Standard RPC calls like `getOwnedObjects` often miss assets locked inside wrapper contracts. Sui Laundromat utilizes the **Sui GraphQL** service to perform a comprehensive two-step scan.

1.  **Loose Object Scan:** The engine queries `address objects` to find NFTs sitting directly in the user's account and identifies `PersonalKioskCap` objects.
2.  **Kiosk Inspection:** The engine iterates through identified Kiosk IDs using the `InspectKiosk` GraphQL query. This retrieves objects locked inside Kiosks (such as those from Prime Machin or TradePort) by analyzing dynamic fields.

---

## 🗳 Voting & Reputation Logic

To ensure the reputation system is robust and free to use, the app implements an off-chain signing strategy.

### The Process
1.  **Sign:** The user signs a message containing a timestamp: `Sign to login... TS: [Timestamp]`.
2.  **Verify:** The signature is sent to the `/api/vote` endpoint, where the server verifies it against the voter's address using `@mysten/sui/verify`.
3.  **Commit:** If valid, the vote is committed to the database via a Postgres RPC function.

### Reputation Scoring
The `handle_vote` database function calculates trust scores atomically. Collections are automatically assigned status labels based on their aggregate community score:

*   **SCAM:** Score < -5
*   **DUBIOUS:** Score between 10 and 50
*   **VERIFIED:** Score > 50

---

## 💾 Database Schema

The system relies on two core tables to maintain data integrity.

**1. Collections**
Stores the aggregate status of a specific object type.
```sql
create table public.collections (
  package_id text not null,
  name text null,
  status text null, -- 'VERIFIED', 'SCAM', 'DUBIOUS', 'UNRATED'
  community_score integer null default 0,
  object_type text not null,
  constraint collections_pkey primary key (object_type)
);
```

**2. Votes**
Tracks individual user votes to prevent duplicate voting and allow users to switch their vote (e.g., changing from Verify to Flag).
```sql
create table public.votes (
  id uuid not null default gen_random_uuid (),
  object_type text null,
  voter_address text not null,
  vote_value integer null, -- 1 or -1
  constraint votes_object_type_voter_address_key unique (object_type, voter_address)
);
```

---

*Built for the Sui Network. Open Source.*