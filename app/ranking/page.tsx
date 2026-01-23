'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import { WalletConnect } from '@/components/WalletConnect';

interface CollectionRank {
  package_id: string;
  name: string;
  status: 'VERIFIED' | 'SCAM' | 'DUBIOUS' | 'UNRATED';
  community_score: number;
}

const PAGE_SIZE = 50;

export default function RankingPage() {
  const [rankings, setRankings] = useState<CollectionRank[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  const observer = useRef<IntersectionObserver | null>(null);
  
  const lastElementRef = useCallback((node: HTMLDivElement) => {
    if (loading) return;
    if (observer.current) observer.current.disconnect();
    
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    
    if (node) observer.current.observe(node);
  }, [loading, hasMore]);

  useEffect(() => {
    const fetchRankings = async () => {
      setLoading(true);
      
      try {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        let query = supabase
          .from('collections')
          .select('package_id, name, status, community_score')
          .order('community_score', { ascending: false })
          .range(from, to);

        if (appliedSearch) {
          query = query.or(`name.ilike.%${appliedSearch}%,package_id.ilike.%${appliedSearch}%`);
        }

        const { data, error } = await query;

        if (error) throw error;

        setRankings(prev => {
          return page === 0 ? (data || []) : [...prev, ...(data || [])];
        });

        if (data && data.length < PAGE_SIZE) {
          setHasMore(false);
        } else {
          setHasMore(true);
        }

      } catch (err) {
        console.error('Error fetching rankings:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRankings();
  }, [page, appliedSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setHasMore(true);
    setRankings([]);
    setAppliedSearch(searchTerm);
  };

  return (
    <div className="min-h-screen pb-20 bg-sui-blue">
      <div 
        className="fixed inset-0 pointer-events-none opacity-10"
        style={{ 
          backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', 
          backgroundSize: '16px 16px' 
        }} 
      />

      <nav className="p-4 flex justify-between items-center max-w-2xl mx-auto relative z-20">
        <Link href="/" className="bg-paper border-3 border-void shadow-neo-sm px-3 py-2 rounded-lg -rotate-1 hover:rotate-0 transition-transform">
          <span className="font-black italic text-xl tracking-tighter">← BACK</span>
        </Link>
        <WalletConnect />
      </nav>

      <main className="max-w-2xl mx-auto px-4 mt-4 relative z-10">
        
        <div className="bg-paper border-3 border-void shadow-neo p-6 rounded-xl mb-6 relative overflow-hidden">
          {/* [ADDED TROPHY IMAGE] */}
          <div className="absolute -right-2 top-4 w-24 h-24 sm:w-32 sm:h-32 rotate-12 opacity-80 pointer-events-none">
             <Image 
                src="/assets/detergent-trophy.png" 
                alt="Trophy" 
                fill 
                className="object-contain" 
             />
          </div>

          <h1 className="text-4xl font-black uppercase mb-2 relative z-10">Trust <br/><span className="text-acid-green bg-void px-2">Leaderboard</span></h1>
          <p className="font-mono text-sm font-bold text-gray-600 mb-4 relative z-10 max-w-[70%]">
            Top community-voted collections on Sui.
          </p>

          <form onSubmit={handleSearchSubmit} className="flex gap-2 relative z-10">
            <input 
              type="text" 
              placeholder="Search Name or Address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="neo-input py-2 text-sm"
            />
            <button 
              type="submit"
              className="bg-void text-white font-black px-4 py-2 border-3 border-void rounded-xl shadow-neo-sm active:translate-y-1 active:shadow-none transition-all uppercase"
            >
              Go
            </button>
          </form>
        </div>

        <div className="flex flex-col gap-3">
          {rankings.map((collection, index) => {
            const isLast = index === rankings.length - 1;
            return (
              <div ref={isLast ? lastElementRef : null} key={`${collection.package_id}-${index}`}>
                <RankCard rank={index + 1} data={collection} />
              </div>
            );
          })}
          
          {loading && (
            <div className="bg-white border-3 border-void p-4 text-center rounded-xl shadow-neo-sm animate-pulse">
              <span className="font-mono font-bold">Loading Data...</span>
            </div>
          )}

          {!loading && rankings.length === 0 && (
            <div className="bg-white border-3 border-void p-8 text-center rounded-xl">
              <p className="font-mono font-bold">No collections found matching your search.</p>
            </div>
          )}
          
          {!loading && !hasMore && rankings.length > 0 && (
            <div className="text-center p-4 opacity-50 font-mono text-xs font-bold text-void">
              /// END OF LIST ///
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function RankCard({ rank, data }: { rank: number; data: CollectionRank }) {
  const [copied, setCopied] = useState(false);
  
  const isTop3 = rank <= 3;
  const rankColor = rank === 1 ? 'bg-yellow-400' : rank === 2 ? 'bg-gray-300' : rank === 3 ? 'bg-orange-300' : 'bg-off-white';
  
  const shortAddr = `${data.package_id.slice(0, 6)}...${data.package_id.slice(-4)}`;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering any potential row clicks
    navigator.clipboard.writeText(data.package_id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group flex items-stretch bg-paper border-3 border-void rounded-lg overflow-hidden shadow-neo-sm hover:translate-x-1 hover:-translate-y-1 hover:shadow-neo transition-all">
      <div className={`w-12 flex-shrink-0 flex items-center justify-center border-r-3 border-void font-black text-xl ${rankColor}`}>
        #{rank}
      </div>

      <div className="flex-1 p-3 flex flex-col justify-center min-w-0">
        <div className="flex justify-between items-start mb-1">
          <h3 className="font-black text-lg leading-none truncate pr-2 uppercase" title={data.name || 'Unknown'}>
            {data.name || 'Unknown Collection'}
          </h3>
          <StatusBadge status={data.status} />
        </div>
        
        <div className="flex justify-between items-end mt-1">
          {/* UPDATED ADDRESS PILL WITH COPY BUTTON */}
          <div className="flex items-center gap-1.5 font-mono text-[10px] bg-gray-100 px-1.5 py-0.5 rounded border border-gray-300 text-gray-500 max-w-[150px] sm:max-w-none">
            <span className="truncate">ID: {shortAddr}</span>
            <button 
              onClick={handleCopy} 
              className="flex items-center justify-center hover:text-void transition-colors focus:outline-none"
              title="Copy Address"
            >
              {copied ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-acid-green"><polyline points="20 6 9 17 4 12"></polyline></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              )}
            </button>
          </div>
          
          <div className="font-mono font-bold text-sm">
            Score: <span className={data.community_score < 0 ? 'text-hot-pink' : 'text-sui-blue'}>
              {data.community_score > 0 ? '+' : ''}{data.community_score}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'VERIFIED') return <span className="bg-acid-green text-void text-[10px] font-black px-1.5 py-0.5 border border-void rounded shadow-[1px_1px_0_black]">LEGIT</span>;
  if (status === 'SCAM') return <span className="bg-hot-pink text-white text-[10px] font-black px-1.5 py-0.5 border border-void rounded shadow-[1px_1px_0_black]">SCAM</span>;
  if (status === 'DUBIOUS') return <span className="bg-alert-orange text-void text-[10px] font-black px-1.5 py-0.5 border border-void rounded shadow-[1px_1px_0_black]">???</span>;
  return <span className="bg-gray-200 text-gray-500 text-[10px] font-black px-1.5 py-0.5 border border-gray-400 rounded">?</span>;
}