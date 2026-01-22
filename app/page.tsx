'use client';

import { useState, useEffect } from 'react';
import { ConnectButton, useCurrentAccount } from '@mysten/dapp-kit';
import { supabase } from '@/lib/supabase';
import { fetchWalletNFTs, SuiNFT } from '@/lib/sui-graphql';

// Data structure combining Blockchain data + DB Reputation data
interface EnrichedNFT extends SuiNFT {
  status: 'VERIFIED' | 'SCAM' | 'DUBIOUS' | 'UNRATED';
  communityScore: number;
  collectionName?: string;
  tradeportUrl?: string;
}

export default function Home() {
  const account = useCurrentAccount();
  
  // UI State
  const [inputAddress, setInputAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [nfts, setNfts] = useState<EnrichedNFT[]>([]);
  const [hasScanned, setHasScanned] = useState(false);

  // Sync Input when Wallet Connects
  useEffect(() => {
    if (account?.address) {
      setInputAddress(account.address);
    }
  }, [account]);

  // The Main Logic
  const handleScan = async () => {
    if (!inputAddress) return;
    setIsLoading(true);
    setHasScanned(false);
    setNfts([]);

    try {
      // 1. Fetch raw NFTs from Sui GraphQL
      const rawNfts = await fetchWalletNFTs(inputAddress);

      if (rawNfts.length === 0) {
        setHasScanned(true);
        setIsLoading(false);
        return;
      }

      // 2. Extract unique Package IDs to query Supabase
      const packageIds = Array.from(new Set(rawNfts.map(n => n.packageId)));

      // 3. Query Supabase for these packages
      // We look for any entry that matches the package_id
      const { data: dbCollections, error } = await supabase
        .from('collections')
        .select('package_id, status, community_score, name, tradeport_url')
        .in('package_id', packageIds);

      if (error) {
        console.error("Supabase Error:", error);
      }

      // 4. Create a Lookup Map (PackageID -> DB Data)
      const dbMap = new Map();
      dbCollections?.forEach((col) => {
        // We map by package_id. 
        // Note: If multiple rows share a package_id (different object types), 
        // this simple map takes the last one. Usually fine for status checks.
        dbMap.set(col.package_id, col);
      });

      // 5. Merge Data
      const enriched: EnrichedNFT[] = rawNfts.map((nft) => {
        const dbRecord = dbMap.get(nft.packageId);
        return {
          ...nft,
          status: dbRecord?.status || 'UNRATED',
          communityScore: dbRecord?.community_score || 0,
          collectionName: dbRecord?.name || null,
          tradeportUrl: dbRecord?.tradeport_url || null,
        };
      });

      // 6. Sort Results: Scams & Unrated first (needs attention), Verified last
      enriched.sort((a, b) => {
        const priority = { SCAM: 1, DUBIOUS: 2, UNRATED: 3, VERIFIED: 4 };
        return priority[a.status] - priority[b.status];
      });

      setNfts(enriched);
      setHasScanned(true);

    } catch (err) {
      console.error(err);
      alert("Error scanning wallet. Check console.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 font-sans selection:bg-blue-500/30">
      
      {/* Navbar */}
      <nav className="border-b border-white/10 bg-neutral-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold">S</div>
            <h1 className="text-xl font-bold tracking-tight">Sui Clean</h1>
          </div>
          <ConnectButton />
        </div>
      </nav>

      {/* Hero / Input Section */}
      <div className="max-w-4xl mx-auto px-6 pt-20 pb-12 text-center">
        <h2 className="text-4xl md:text-5xl font-bold mb-6 bg-gradient-to-b from-white to-neutral-400 bg-clip-text text-transparent">
          Audit your Sui Wallet
        </h2>
        <p className="text-neutral-400 text-lg mb-8 max-w-2xl mx-auto">
          Detect verified collections, spot unrated spam, and clean up your portfolio using community-sourced data.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
          <input 
            type="text" 
            value={inputAddress}
            onChange={(e) => setInputAddress(e.target.value)}
            placeholder="Enter Sui Address (0x...)"
            className="flex-1 bg-neutral-900 border border-white/10 rounded-xl px-5 py-4 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none font-mono transition-all"
          />
          <button 
            onClick={handleScan}
            disabled={isLoading || !inputAddress}
            className="bg-blue-600 hover:bg-blue-500 disabled:bg-neutral-800 disabled:text-neutral-500 px-8 py-4 rounded-xl font-bold transition-all shadow-lg shadow-blue-900/20 active:scale-95"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Scanning...
              </span>
            ) : 'Scan Wallet'}
          </button>
        </div>
      </div>

      {/* Results Section */}
      <div className="max-w-7xl mx-auto px-6 pb-20">
        {hasScanned && (
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-2xl font-bold">Wallet Holdings</h3>
            <span className="bg-neutral-800 px-3 py-1 rounded-full text-sm text-neutral-400">
              {nfts.length} Objects Found
            </span>
          </div>
        )}

        {hasScanned && nfts.length === 0 && (
          <div className="text-center py-20 bg-neutral-900/50 rounded-2xl border border-white/5">
            <p className="text-xl text-neutral-400">No NFTs found with display data in this wallet.</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {nfts.map((nft) => (
            <div 
              key={nft.objectId} 
              className={`
                group relative bg-neutral-900 rounded-2xl overflow-hidden border transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl
                ${nft.status === 'VERIFIED' ? 'border-green-500/20 shadow-green-900/10' : ''}
                ${nft.status === 'SCAM' ? 'border-red-500/50 shadow-red-900/20' : ''}
                ${nft.status === 'UNRATED' ? 'border-yellow-500/20' : ''}
                ${nft.status === 'DUBIOUS' ? 'border-orange-500/40' : ''}
              `}
            >
              {/* Image Container */}
              <div className="aspect-square bg-neutral-800 relative overflow-hidden">
                {nft.imageUrl ? (
                  <img 
                    src={nft.imageUrl} 
                    alt={nft.name || 'NFT'} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                    onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/202020/606060?text=No+Image'; }}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-neutral-600 gap-2">
                    <span>📷</span>
                    <span className="text-xs">No Metadata</span>
                  </div>
                )}
                
                {/* Floating Status Badge */}
                <div className="absolute top-3 right-3">
                  <Badge status={nft.status} />
                </div>
              </div>

              {/* Info Container */}
              <div className="p-5">
                <div className="mb-3">
                  <h4 className="font-bold text-lg truncate text-white" title={nft.name || 'Unknown'}>
                    {nft.name || 'Unknown Object'}
                  </h4>
                  <p className="text-sm text-neutral-400 truncate">
                    {nft.collectionName || 'Unknown Collection'}
                  </p>
                </div>

                {/* Tech Details */}
                <div className="space-y-2 mb-4">
                   <div className="flex items-center justify-between text-xs text-neutral-500 bg-black/20 p-2 rounded">
                      <span className="font-mono">Pkg</span>
                      <span className="font-mono truncate w-24" title={nft.packageId}>{nft.packageId.slice(0, 6)}...{nft.packageId.slice(-4)}</span>
                   </div>
                </div>

                {/* Actions Footer */}
                <div className="pt-4 border-t border-white/5 flex justify-between items-center">
                  <div className="text-xs text-neutral-500">
                     Score: <span className={`${nft.communityScore < 0 ? 'text-red-400' : 'text-green-400'}`}>{nft.communityScore}</span>
                  </div>

                  {nft.tradeportUrl && (
                    <a 
                      href={nft.tradeportUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                    >
                      TradePort ↗
                    </a>
                  )}
                </div>
                
                {/* Scam Actions */}
                {nft.status !== 'VERIFIED' && (
                  <button className="mt-3 w-full py-2 bg-neutral-800 hover:bg-red-900/30 text-neutral-400 hover:text-red-400 text-xs font-bold rounded transition-colors uppercase tracking-wider">
                    Flag / Burn
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

// Visual Badge Component
function Badge({ status }: { status: string }) {
  const styles = {
    VERIFIED: "bg-green-500/20 text-green-400 border-green-500/30",
    SCAM: "bg-red-500/20 text-red-400 border-red-500/30",
    DUBIOUS: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    UNRATED: "bg-neutral-500/20 text-neutral-400 border-neutral-500/30",
  };

  const labels = {
    VERIFIED: "✓ VERIFIED",
    SCAM: "⚠️ SCAM",
    DUBIOUS: "? DUBIOUS",
    UNRATED: "UNRATED",
  };

  const style = styles[status as keyof typeof styles] || styles.UNRATED;
  const label = labels[status as keyof typeof labels] || status;

  return (
    <span className={`${style} text-[10px] font-bold px-2.5 py-1 rounded-full border backdrop-blur-md shadow-sm`}>
      {label}
    </span>
  );
}