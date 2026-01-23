"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const SECTIONS = [
  { id: "intro", label: "Introduction" },
  { id: "architecture", label: "Architecture" },
  { id: "scanning", label: "Scanning Engine" },
  { id: "voting", label: "Voting Logic" },
  { id: "ranking", label: "Ranking System" },
  { id: "database", label: "Database Schema" },
  { id: "rpc", label: "RPC Functions" },
];

const REPO_BASE = "https://github.com/buggzeth/sui-wallet-cleanup/tree/master";

const CodeLink = ({ path, label }: { path: string; label: string }) => (
  <a
    href={`${REPO_BASE}/${path}`}
    target="_blank"
    rel="noopener noreferrer"
    className="text-hot-pink hover:underline decoration-2 underline-offset-2 font-mono bg-void/5 px-1 rounded"
  >
    {label}
  </a>
);

export default function DocumentationPage() {
  const [activeSection, setActiveSection] = useState("intro");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const sections = SECTIONS.map((s) => document.getElementById(s.id));
      const scrollPos = window.scrollY + 100;

      for (const section of sections) {
        if (
          section &&
          section.offsetTop <= scrollPos &&
          section.offsetTop + section.offsetHeight > scrollPos
        ) {
          setActiveSection(section.id);
        }
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      window.scrollTo({ top: el.offsetTop - 80, behavior: "smooth" });
      setIsMobileMenuOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-sui-blue text-void font-heading relative selection:bg-hot-pink selection:text-white">
      <div
        className="fixed inset-0 z-0 pointer-events-none opacity-20"
        style={{
          backgroundImage: "radial-gradient(#000 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      <header className="md:hidden fixed top-0 left-0 right-0 z-50 bg-paper border-b-3 border-void h-16 flex items-center justify-between px-4 shadow-neo-sm">
        <Link href="/" className="font-black italic text-xl tracking-tighter">
          /// SUI LAUNDROMAT
        </Link>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="bg-void text-white w-10 h-10 flex items-center justify-center border-2 border-void rounded shadow-[2px_2px_0_0_rgba(0,0,0,0.2)] active:translate-y-1 active:shadow-none transition-all"
        >
          {isMobileMenuOpen ? "✕" : "☰"}
        </button>
      </header>

      <aside className="hidden md:flex flex-col fixed top-0 left-0 bottom-0 w-64 bg-paper border-r-3 border-void z-40 overflow-y-auto">
        <div className="p-6 border-b-3 border-void bg-acid-green">
          <Link
            href="/"
            className="block text-2xl font-black italic tracking-tighter hover:underline"
          >
            ← BACK TO APP
          </Link>
          <div className="mt-2 font-mono text-xs font-bold opacity-75">
            DOCS v1.0
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              onClick={() => scrollTo(section.id)}
              className={`w-full text-left font-mono font-bold text-sm px-4 py-3 border-2 rounded-lg transition-all
                ${
                  activeSection === section.id
                    ? "bg-void text-white border-void shadow-neo-sm translate-x-1"
                    : "bg-white border-transparent hover:border-void hover:bg-off-white text-gray-500 hover:text-void"
                }`}
            >
              {section.label.toUpperCase()}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t-3 border-void bg-void text-white">
          <p className="font-mono text-xs text-center">
            Open Source
            <br />
            Built for Sui Network
          </p>
        </div>
      </aside>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-sui-blue pt-20 px-4 pb-4 md:hidden overflow-y-auto">
          <div className="flex flex-col gap-2">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                onClick={() => scrollTo(section.id)}
                className="w-full bg-paper border-3 border-void p-4 text-left font-black uppercase shadow-neo-sm active:translate-y-1 active:shadow-none"
              >
                {section.label}
              </button>
            ))}
            <Link
              href="/"
              className="mt-4 w-full bg-void text-white border-3 border-white p-4 text-center font-black uppercase shadow-neo-sm"
            >
              Launch App
            </Link>
          </div>
        </div>
      )}

      <main className="relative z-10 pt-20 md:pt-10 px-4 md:ml-64 max-w-4xl mx-auto pb-32">
        <DocSection id="intro" title="Introduction">
          <p className="font-mono font-bold text-lg mb-4">
            Sui Laundromat is a mobile-first dApp designed to detect, flag, and
            burn spam NFTs on the Sui Network.
          </p>
          <p className="mb-4">
            The application combines on-chain scanning with a community-driven
            reputation system. Users can "Verify" legitimate collections or
            "Flag" scams. This data creates a reputation layer stored in DB,
            helping users clean their wallets with confidence.
          </p>
          <div className="bg-void text-acid-green p-4 font-mono text-sm border-2 border-void rounded-lg shadow-neo-sm">
            <strong>Key Features:</strong>
            <ul className="list-disc pl-5 mt-2 space-y-1 text-white">
              <li>Deep object scanning (including Kiosks).</li>
              <li>Community voting via signed personal messages.</li>
              <li>Bulk burn functionality (transfer to 0x0...00).</li>
              <li>Local storage preferences (Hide/Pin).</li>
            </ul>
          </div>
        </DocSection>

        <DocSection id="architecture" title="Architecture">
          <p className="mb-4">
            The application is built on the{" "}
            <strong>Next.js 14 App Router</strong> using the{" "}
            <strong>Mysten dApp Kit</strong> for wallet integration.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <ArchCard title="Frontend" icon="💻">
              React Query for state management. Tailwind CSS with a custom
              Neo-Brutalist configuration.{" "}
              <CodeLink path="lib/sui-graphql.ts" label="sui-graphql.ts" /> for
              data fetching.
            </ArchCard>
            <ArchCard title="Backend" icon="⚡">
              PostgreSQL for storing reputation data. Next.js API Routes (
              <CodeLink path="app/api/vote/route.ts" label="/api/vote" />)
              handle signature verification.
            </ArchCard>
          </div>
        </DocSection>

        <DocSection id="scanning" title="Scanning Engine">
          <p className="mb-4">
            The scanner (
            <CodeLink path="lib/sui-graphql.ts" label="lib/sui-graphql.ts" />)
            bypasses the standard RPC `getOwnedObjects` in favor of the{" "}
            <strong>Sui GraphQL</strong> service for improved performance and
            depth.
          </p>
          <h4 className="font-bold text-xl mb-2">The Two-Step Process:</h4>
          <ol className="list-decimal pl-5 space-y-2 font-mono text-sm font-bold text-gray-700 mb-6">
            <li>
              <strong>Loose Object Scan:</strong> We query `address objects ...
              ` to find NFTs sitting directly in the user's account. This step
              also identifies `PersonalKioskCap` objects.
            </li>
            <li>
              <strong>Kiosk Inspection:</strong> We iterate through identified
              Kiosk IDs using the `InspectKiosk` GraphQL query to retrieve
              objects locked inside Kiosks (e.g., Prime Machin, TradePort).
            </li>
          </ol>
          <CodeSnippet
            code={`// Example GraphQL Query for Kiosks
query InspectKiosk($kioskId: SuiAddress!) {
  object(address: $kioskId) {
    dynamicFields(first: 50) {
      nodes {
        value {
          ... on MoveObject {
            contents { type { repr } json }
          }
        }
      }
    }
  }
}`}
          />
        </DocSection>

        <DocSection id="voting" title="Voting Logic">
          <p className="mb-4">
            To prevent gas fees for voting, we utilize{" "}
            <strong>off-chain signing</strong>.
          </p>
          <ul className="list-disc pl-5 mb-6 space-y-2">
            <li>
              Users sign a message:{" "}
              <code className="bg-off-white px-1 border border-gray-300 rounded text-sm">
                Sign to login... TS: [Timestamp]
              </code>
              .
            </li>
            <li>
              The signature is sent to{" "}
              <CodeLink path="app/api/vote/route.ts" label="/api/vote" />.
            </li>
            <li>
              Server verifies the signature against the voter's address using
              `@mysten/sui/verify`.
            </li>
            <li>
              If valid, the vote is committed to the database via a Postgres RPC
              function.
            </li>
          </ul>
        </DocSection>

        <DocSection id="ranking" title="Ranking System">
          <p className="mb-4">
            The Ranking page (
            <CodeLink path="app/ranking/page.tsx" label="/ranking" />) serves as
            a source of truth for collection safety on the Sui Network. It
            features infinite scrolling and real-time filtering.
          </p>
          <div className="bg-white border-l-4 border-hot-pink p-4 my-4 font-mono text-xs shadow-sm">
            <strong>Goal:</strong> Provide a transparent, community-ordered list
            of collections to help users identify legitimate assets vs. copycat
            scams.
          </div>

          <h4 className="font-bold text-lg mb-2">Technical Implementation:</h4>
          <ul className="list-disc pl-5 font-mono text-sm space-y-2 mb-4">
            <li>
              <strong>Infinite Scroll:</strong> Uses `IntersectionObserver` on
              the last element of the list to detect when the user reaches the
              bottom, triggering a fetch for the next 50 records via Supabase
              `.range()`.
            </li>
            <li>
              <strong>Search Logic:</strong> The search bar queries both the
              collection name and the package ID simultaneously using the OR
              syntax with ILIKE for case-insensitive matching.
            </li>
          </ul>

          <div className="mt-4">
            <CodeSnippet
              code={`// Infinite Scroll & Search Query
const from = page * PAGE_SIZE;
const to = from + PAGE_SIZE - 1;

let query = supabase
  .from('collections')
  .select(...)
  .order('community_score', { ascending: false })
  .range(from, to);

if (searchTerm) {
  // Search Name OR Package ID
  query = query.or(\`name.ilike.%$\{searchTerm}%,package_id.ilike.%$\{searchTerm}%\`);
}`}
            />
          </div>
        </DocSection>

        <DocSection id="database" title="Database Schema">
          <p className="mb-4">
            The reputation system relies on two core tables in the DB.
          </p>

          <h4 className="font-black text-lg mt-6 mb-2">1. Collections Table</h4>
          <p className="text-sm mb-2">
            Stores the aggregate score and status of a specific object type.
          </p>
          <CodeSnippet
            code={`create table public.collections (
  package_id text not null,
  name text null,
  status text null, -- 'VERIFIED', 'SCAM', 'DUBIOUS', 'UNRATED'
  community_score integer null default 0,
  object_type text not null,
  constraint collections_pkey primary key (object_type)
);`}
          />

          <h4 className="font-black text-lg mt-6 mb-2">2. Votes Table</h4>
          <p className="text-sm mb-2">
            Tracks individual user votes to prevent duplicate voting and allow
            vote switching.
          </p>
          <CodeSnippet
            code={`create table public.votes (
  id uuid not null default gen_random_uuid (),
  object_type text null,
  voter_address text not null,
  vote_value integer null, -- 1 or -1
  constraint votes_object_type_voter_address_key unique (object_type, voter_address)
);`}
          />
        </DocSection>

        <DocSection id="rpc" title="RPC Functions">
          <p className="mb-4">
            The `handle_vote` function encapsulates the business logic for
            calculating trust. It updates scores atomically and auto-assigns
            status labels.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 text-center font-mono text-xs font-bold">
            <div className="bg-hot-pink text-white p-2 rounded border-2 border-void shadow-sm">
              SCORE &lt; -5
              <br />= SCAM
            </div>
            <div className="bg-yellow-400 text-black p-2 rounded border-2 border-void shadow-sm">
              10 &lt; SCORE &lt; 50
              <br />= DUBIOUS
            </div>
            <div className="bg-acid-green text-void p-2 rounded border-2 border-void shadow-sm">
              SCORE &gt; 50
              <br />= VERIFIED
            </div>
          </div>

          <CodeSnippet
            code={`create or replace function handle_vote(
  _object_type text,
  _voter_address text,
  _vote_value int,
  _collection_name text DEFAULT 'Unknown Collection'
)
returns void
language plpgsql
as $$
declare
  old_vote int;
  new_score int;
  new_status text;
begin
  -- 1. Check previous vote
  select vote_value into old_vote
  from votes
  where object_type = _object_type and voter_address = _voter_address;

  -- 2. Upsert Vote
  insert into votes (object_type, voter_address, vote_value)
  values (_object_type, _voter_address, _vote_value)
  on conflict (object_type, voter_address)
  do update set vote_value = _vote_value, created_at = now();

  -- 3. Update Score & Status Logic...
  -- (See detailed implementation in migration file)
end;
$$;`}
          />
        </DocSection>

        <div className="mt-20 text-center opacity-50 font-mono text-sm">
          End of Documentation
        </div>
      </main>
    </div>
  );
}

function DocSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mb-16 scroll-mt-24">
      <div className="bg-paper border-3 border-void shadow-neo p-6 md:p-10 rounded-xl relative overflow-hidden">
        <h2 className="text-3xl md:text-4xl font-black uppercase mb-6 border-b-4 border-acid-green inline-block pb-1">
          {title}
        </h2>
        <div className="relative z-10 text-gray-800 leading-relaxed">
          {children}
        </div>
      </div>
    </section>
  );
}

function ArchCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-off-white border-2 border-void rounded-lg p-4 shadow-sm hover:shadow-neo-sm transition-shadow">
      <div className="text-2xl mb-2">{icon}</div>
      <h3 className="font-black text-lg mb-1">{title}</h3>
      <p className="font-mono text-xs text-gray-600 leading-relaxed">
        {children}
      </p>
    </div>
  );
}

function CodeSnippet({ code }: { code: string }) {
  return (
    <div className="relative group">
      <div className="absolute -top-3 -left-2 bg-void text-white font-mono text-[10px] px-2 py-0.5 rounded-t border-2 border-void">
        SOURCE
      </div>
      <pre className="bg-void text-acid-green p-4 rounded-lg border-3 border-gray-800 overflow-x-auto shadow-neo-sm text-xs md:text-sm font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}