// --- START OF FILE app/page.tsx ---

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  ConnectButton, 
  useCurrentAccount, 
  useSignAndExecuteTransaction, 
  useSignPersonalMessage 
} from '@mysten/dapp-kit';
import { WalletConnect } from '@/components/WalletConnect';
import { Transaction } from '@mysten/sui/transactions';
import { supabase } from '@/lib/supabase';
import { fetchWalletNFTs, SuiNFT } from '@/lib/sui-graphql';

// --- TYPES ---
interface EnrichedNFT extends SuiNFT {
  status: 'VERIFIED' | 'SCAM' | 'DUBIOUS' | 'UNRATED';
  communityScore: number;
  collectionName?: string;
  tradeportUrl?: string;
  isHidden?: boolean; 
}

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000000000000000000000000000';

export default function Home() {
  const account = useCurrentAccount();
  const { mutate: signAndExecute } = useSignAndExecuteTransaction();
  const { mutate: signMessage } = useSignPersonalMessage();
  
  const [inputAddress, setInputAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [nfts, setNfts] = useState<EnrichedNFT[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  
  // --- BULK STATE ---
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // --- UI STATE ---
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ 
    isOpen: boolean; 
    title: string; 
    message: string; 
    actionLabel: string;
    onConfirm: () => void; 
  }>({ isOpen: false, title: '', message: '', actionLabel: 'Confirm', onConfirm: () => {} });

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (account?.address) setInputAddress(account.address);
    const stored = localStorage.getItem('sui-clean-hidden');
    if (stored) setHiddenIds(JSON.parse(stored));
  }, [account]);

  const handleScan = async () => {
    if (!inputAddress) return;
    setIsLoading(true);
    setHasScanned(false);
    setNfts([]);
    setSelectedIds(new Set()); // Reset selection

    try {
      const rawNfts = await fetchWalletNFTs(inputAddress);
      
      if (rawNfts.length === 0) {
        setHasScanned(true);
        setIsLoading(false);
        showToast("No NFTs found in this wallet.", "info");
        return;
      }

      const packageIds = Array.from(new Set(rawNfts.map(n => n.packageId)));
      
      const { data: dbCollections } = await supabase
        .from('collections')
        .select('package_id, status, community_score, name, tradeport_url')
        .in('package_id', packageIds);

      const dbMap = new Map();
      dbCollections?.forEach((col) => dbMap.set(col.package_id, col));

      const enriched: EnrichedNFT[] = rawNfts.map((nft) => {
        const dbRecord = dbMap.get(nft.packageId);
        return {
          ...nft,
          status: dbRecord?.status || 'UNRATED',
          communityScore: dbRecord?.community_score || 0,
          collectionName: dbRecord?.name || null,
          tradeportUrl: dbRecord?.tradeport_url || null,
          isHidden: hiddenIds.includes(nft.objectId)
        };
      });

      enriched.sort((a, b) => {
        const priority = { SCAM: 1, DUBIOUS: 2, UNRATED: 3, VERIFIED: 4 };
        return priority[a.status] - priority[b.status];
      });

      setNfts(enriched);
      setHasScanned(true);

    } catch (err) {
      console.error(err);
      showToast("Error scanning wallet. Check console.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // --- BULK LOGIC ---
  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkBurnPrompt = () => {
    if (!account) return showToast("Connect wallet first.", "error");
    if (selectedIds.size === 0) return;

    setConfirmModal({
      isOpen: true,
      title: "🔥 BULK BURN 🔥",
      message: `You are about to burn ${selectedIds.size} item(s).\n\nThey will be sent to 0x0...00 and cannot be recovered.`,
      actionLabel: `BURN ${selectedIds.size} ITEMS`,
      onConfirm: executeBulkBurn
    });
  };

  const executeBulkBurn = () => {
    setConfirmModal(prev => ({ ...prev, isOpen: false }));
    
    try {
      const tx = new Transaction();
      
      // Add all selected objects to the transaction
      // Note: This relies on the objects not being in Kiosks (per user instruction)
      const targets = Array.from(selectedIds).map(id => tx.object(id));
      
      tx.transferObjects(targets, tx.pure.address(ZERO_ADDRESS));

      signAndExecute({ transaction: tx }, {
        onSuccess: () => {
          showToast(`Success! ${selectedIds.size} items burned.`, "success");
          // Remove burned items from UI
          setNfts(prev => prev.filter(n => !selectedIds.has(n.objectId)));
          setSelectedIds(new Set());
        },
        onError: (err) => {
          console.error(err);
          showToast("Bulk burn failed. See console.", "error");
        }
      });
    } catch (e) {
      console.error(e);
      showToast("Error constructing transaction", "error");
    }
  };

  // --- SINGLE ACTIONS ---
  const handleBurnPrompt = (nft: EnrichedNFT) => {
    if (!account) return showToast("Connect wallet first.", "error");
    
    setConfirmModal({
      isOpen: true,
      title: "🔥 BURN WARNING 🔥",
      message: `You are about to send:\n"${nft.name || 'Item'}"\n\nTo the ZERO address. This cannot be undone.`,
      actionLabel: "YES, BURN IT",
      onConfirm: () => executeBurn(nft)
    });
  };

  const executeBurn = (nft: EnrichedNFT) => {
    setConfirmModal(prev => ({ ...prev, isOpen: false })); 

    const tx = new Transaction();
    tx.transferObjects(
      [tx.object(nft.objectId)], 
      tx.pure.address(ZERO_ADDRESS)
    );

    signAndExecute({ transaction: tx }, {
      onSuccess: () => {
        showToast("Object Burned!", "success");
        setNfts(prev => prev.filter(n => n.objectId !== nft.objectId));
      },
      onError: (err) => {
        console.error(err);
        showToast("Burn failed. See console.", "error");
      }
    });
  };

  const handleHide = (nft: EnrichedNFT) => {
    const newHidden = [...hiddenIds, nft.objectId];
    setHiddenIds(newHidden);
    localStorage.setItem('sui-clean-hidden', JSON.stringify(newHidden));
    setNfts(prev => prev.map(n => n.objectId === nft.objectId ? { ...n, isHidden: true } : n));
    showToast("Item hidden from view.", "info");
  };

  const handleVote = (nft: EnrichedNFT, voteValue: 1 | -1) => {
    if (!account) return showToast("Connect wallet to vote.", "error");
    
    const sessionKey = `sui_clean_session_${account.address}`;
    const now = Date.now();

    const submitVote = async (bytes: string, signature: string) => {
      try {
        const nameToSubmit = nft.collectionName || nft.name || "Unknown Object";
        const res = await fetch('/api/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            signedBytes: bytes, 
            signature: signature,
            voterAddress: account.address,
            objectType: nft.type, 
            voteValue,
            collectionName: nameToSubmit
          })
        });

        const data = await res.json();
        
        if (!res.ok) {
           if (res.status === 401) {
             localStorage.removeItem(sessionKey);
             showToast(`Session Expired: ${data.error}`, "error");
           } else {
             throw new Error(data.error);
           }
           return;
        }

        showToast("Vote Cast Successfully!", "success");
        setNfts(prev => prev.map(n => {
          if (n.packageId === nft.packageId) {
            return { ...n, communityScore: n.communityScore + voteValue }; 
          }
          return n;
        }));

      } catch (e: any) {
        console.error("Vote Error:", e);
        showToast(e.message || "Vote failed", "error");
      }
    };

    const stored = localStorage.getItem(sessionKey);
    let session = stored ? JSON.parse(stored) : null;
    if (session && session.timestamp && (now - session.timestamp < (60 * 60 * 1000))) {
      submitVote(session.bytes, session.signature);
      return;
    }

    const timestamp = now;
    const messageText = `Sign to login to Sui Laundromat.\nThis allows you to vote on collections for 1 hour.\n\nTS: ${timestamp}`;
    
    signMessage(
      { message: new TextEncoder().encode(messageText) },
      {
        onSuccess: (result) => {
          const newSession = { signature: result.signature, bytes: result.bytes, timestamp };
          localStorage.setItem(sessionKey, JSON.stringify(newSession));
          submitVote(result.bytes, result.signature);
        },
        onError: (err) => {
          console.error("Sign failed", err);
          showToast("Signature failed.", "error");
        }
      }
    );
  };

  const isOwner = account?.address === inputAddress;
  const marqueeText = "/// SUI LAUNDROMAT /// DETECT SPAM /// PROTECT YOUR WALLET /// COMMUNITY POWERED /// ";

  return (
    <main className="min-h-screen pb-32">
      <div className="bg-void text-acid-green py-2 overflow-hidden font-mono font-bold text-sm tracking-widest relative z-50 flex">
        <div className="animate-marquee whitespace-nowrap flex-shrink-0 px-2">{marqueeText}{marqueeText}</div>
        <div className="animate-marquee whitespace-nowrap flex-shrink-0 px-2">{marqueeText}{marqueeText}</div>
      </div>


      <nav className="p-4 flex justify-between items-center max-w-2xl mx-auto">
        {/* Adjusted text size for mobile safety */}
        <div className="bg-paper border-3 border-void shadow-neo-sm px-3 py-2 rounded-lg -rotate-2 shrink-0">
          <h1 className="text-xl sm:text-2xl font-black italic tracking-tighter">SUI LAUNDROMAT</h1>
        </div>
        
        <div id="wallet-btn-wrapper" className="shrink-0 ml-2">
          <WalletConnect />
        </div>
      </nav>

      <div className="max-w-xl mx-auto px-4 mt-6">
        <div className="neo-box p-6 mb-8 bg-paper relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-32 h-32 bg-acid-green rounded-full border-3 border-void opacity-50" />
          
          <h2 className="text-4xl font-black mb-2 uppercase relative z-10 leading-9">
            Audit Your <br/>
            <span className="text-sui-blue bg-void px-2">Stash</span>
          </h2>
          <p className="font-mono text-sm mb-6 text-gray-600 font-bold relative z-10">
            Find the junk. Keep the gems.
          </p>

          <div className="flex flex-col gap-3">
            <input 
              type="text" 
              value={inputAddress}
              onChange={(e) => setInputAddress(e.target.value)}
              placeholder="0x..."
              className="neo-input truncate"
            />
            <button 
              onClick={handleScan}
              disabled={isLoading || !inputAddress}
              className={`
                w-full py-4 text-xl font-black uppercase tracking-wider border-3 border-void rounded-xl shadow-neo transition-all
                ${isLoading ? 'bg-gray-200 cursor-not-allowed' : 'bg-acid-green hover:bg-yellow-300 active:shadow-neo-pressed active:translate-x-[4px] active:translate-y-[4px]'}
              `}
            >
              {isLoading ? 'SCANNING...' : 'SCAN WALLET'}
            </button>
          </div>
        </div>

        {hasScanned && (
          <div className="mb-4 flex items-center justify-between px-2">
            <h3 className="text-xl font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,1)]">
              RESULTS ({nfts.filter(n => !n.isHidden).length})
            </h3>
            {/* BULK TOGGLE HINT */}
            {nfts.length > 0 && isOwner && (
               <div className="font-mono text-xs font-bold bg-white px-2 py-1 rounded border-2 border-void">
                 TAP CARDS TO SELECT
               </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {hasScanned && nfts.filter(n => !n.isHidden).length === 0 && (
             <div className="neo-box p-8 text-center bg-off-white col-span-full">
                <div className="text-4xl mb-2">🤷‍♂️</div>
                <h3 className="font-bold">Nothing found.</h3>
                <p className="font-mono text-xs">Wallet is clean or all items are hidden.</p>
             </div>
          )}

          {nfts.filter(n => !n.isHidden).map((nft) => (
            <NeoCard 
              key={nft.objectId} 
              nft={nft} 
              isOwner={isOwner}
              isSelected={selectedIds.has(nft.objectId)}
              onToggleSelect={() => toggleSelection(nft.objectId)}
              onBurn={() => handleBurnPrompt(nft)}
              onHide={() => handleHide(nft)}
              onVote={(val) => handleVote(nft, val)}
            />
          ))}
        </div>
      </div>

      {/* --- BULK ACTION BAR --- */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-4 z-[90] flex justify-center animate-slide-up">
          <div className="bg-void text-white p-4 rounded-xl border-t-4 border-acid-green shadow-neo-lg max-w-md w-full flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="font-black text-acid-green text-lg">{selectedIds.size} SELECTED</span>
              <span className="font-mono text-xs text-gray-400">Ready to clean.</span>
            </div>
            <button 
              onClick={handleBulkBurnPrompt}
              className="bg-hot-pink text-white font-black px-6 py-3 rounded-lg border-2 border-white hover:bg-red-600 active:scale-95 transition-transform"
            >
              BURN ALL 🔥
            </button>
          </div>
        </div>
      )}

      {/* --- TOAST & MODAL --- */}
      {toast && (
        <div className="fixed bottom-24 left-4 right-4 z-[100] flex justify-center pointer-events-none">
          <div className="animate-slide-up pointer-events-auto bg-paper border-3 border-void shadow-neo-lg px-6 py-4 rounded-xl flex items-center gap-3 max-w-sm w-full">
            <div className={`w-3 h-3 rounded-full border-2 border-void flex-shrink-0 ${
              toast.type === 'error' ? 'bg-hot-pink' : 
              toast.type === 'success' ? 'bg-acid-green' : 'bg-sui-blue'
            }`} />
            <p className="font-mono font-bold text-sm">{toast.msg}</p>
          </div>
        </div>
      )}

      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
           <div className="bg-paper border-3 border-void shadow-neo-lg p-6 rounded-xl max-w-sm w-full transform scale-100 animate-in zoom-in-95 duration-200">
             <h3 className="text-2xl font-black uppercase mb-4 text-center text-hot-pink">{confirmModal.title}</h3>
             <p className="font-mono text-sm mb-8 font-bold whitespace-pre-wrap text-center">{confirmModal.message}</p>
             <div className="flex gap-4">
               <button 
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  className="flex-1 py-3 font-bold border-3 border-void rounded-lg hover:bg-gray-200 shadow-neo-sm active:shadow-none active:translate-x-[2px] active:translate-y-[2px]"
               >
                 CANCEL
               </button>
               <button 
                  onClick={confirmModal.onConfirm}
                  className="flex-1 py-3 font-bold border-3 border-void rounded-lg bg-hot-pink text-white hover:bg-red-600 shadow-neo-sm active:shadow-none active:translate-x-[2px] active:translate-y-[2px]"
               >
                 {confirmModal.actionLabel}
               </button>
             </div>
           </div>
        </div>
      )}
    </main>
  );
}

// --- UPDATED CARD COMPONENT ---

function NeoCard({ 
  nft, 
  isOwner,
  isSelected,
  onToggleSelect,
  onBurn,
  onHide,
  onVote 
}: { 
  nft: EnrichedNFT, 
  isOwner: boolean,
  isSelected: boolean,
  onToggleSelect: () => void,
  onBurn: () => void,
  onHide: () => void,
  onVote: (val: 1 | -1) => void
}) {
  const isScam = nft.status === 'SCAM';
  let borderColor = isSelected ? 'border-acid-green' : 'border-void';
  let bgColor = isSelected ? 'bg-void' : (isScam ? 'bg-red-50' : 'bg-paper');
  let textColor = isSelected ? 'text-white' : 'text-void';
  
  return (
    <div 
      onClick={isOwner ? onToggleSelect : undefined}
      className={`
        relative border-3 ${borderColor} rounded-xl overflow-hidden shadow-neo ${bgColor} ${textColor}
        transition-all hover:-translate-y-1 hover:rotate-1 group/card cursor-pointer
      `}
    >
      {/* SELECTION OVERLAY INDICATOR */}
      {isOwner && (
        <div className={`absolute top-2 left-2 z-20 w-6 h-6 border-2 border-void rounded flex items-center justify-center ${isSelected ? 'bg-acid-green' : 'bg-white'}`}>
           {isSelected && <span className="text-void font-black text-xs">✓</span>}
        </div>
      )}

      {/* Header Bar */}
      <div className={`${isSelected ? 'bg-gray-800 border-gray-600' : 'bg-void border-void'} text-white px-3 py-1 flex justify-between items-center border-b-3 h-[38px] pl-10`}>
        <span className="font-mono text-[10px] uppercase truncate max-w-[100px] text-gray-300">
          {nft.type.split('::')[1] || 'NFT'}
        </span>
        
        {/* INTERACTIVE TRAFFIC LIGHTS */}
        <div className="flex gap-1 items-center h-full">
          {isOwner ? (
            <>
               <button 
                  onClick={(e) => { e.stopPropagation(); onBurn(); }}
                  title="Burn"
                  className="group relative w-3 h-3 rounded-full bg-red-500 border border-white transition-all duration-300 ease-out hover:w-16 hover:rounded-md flex items-center justify-center overflow-hidden"
                >
                  <span className="text-[9px] font-bold text-white opacity-0 group-hover:opacity-100 whitespace-nowrap px-1 transition-opacity duration-200">BURN</span>
               </button>
               <button 
                  onClick={(e) => { e.stopPropagation(); onHide(); }}
                  title="Hide"
                  className="group relative w-3 h-3 rounded-full bg-yellow-400 border border-white transition-all duration-300 ease-out hover:w-16 hover:rounded-md flex items-center justify-center overflow-hidden"
               >
                  <span className="text-[9px] font-bold text-black opacity-0 group-hover:opacity-100 whitespace-nowrap px-1 transition-opacity duration-200">HIDE</span>
               </button>
               <button 
                  onClick={(e) => { e.stopPropagation(); onVote(1); }}
                  title="Legit"
                  className="group relative w-3 h-3 rounded-full bg-green-400 border border-white transition-all duration-300 ease-out hover:w-16 hover:rounded-md flex items-center justify-center overflow-hidden"
               >
                  <span className="text-[9px] font-bold text-black opacity-0 group-hover:opacity-100 whitespace-nowrap px-1 transition-opacity duration-200">LEGIT</span>
               </button>
            </>
          ) : (
            <>
               <div className="w-2 h-2 rounded-full bg-red-500 border border-white opacity-50"></div>
               <div className="w-2 h-2 rounded-full bg-yellow-400 border border-white opacity-50"></div>
               <div className="w-2 h-2 rounded-full bg-green-400 border border-white opacity-50"></div>
            </>
          )}
        </div>
      </div>

      {/* Image Area */}
      <div className={`aspect-square ${isSelected ? 'opacity-50 grayscale' : 'bg-gray-200'} relative border-b-3 border-void group/image`}>
        {nft.imageUrl ? (
          <img 
            src={nft.imageUrl} 
            alt="NFT" 
            className="w-full h-full object-cover grayscale-[20%] group-hover/image:grayscale-0 transition-all"
            loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/eeeeee/000000?text=NO+IMG'; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-black text-gray-300 text-4xl">
            {nft.type.includes('suins') ? 'NS' : '?'}
          </div>
        )}

        <div className="absolute top-2 right-2 rotate-12 z-10">
           <Stamp status={nft.status} />
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col">
        <h4 className="font-black text-lg leading-5 mb-1 line-clamp-2 break-all" title={nft.name}>
          {nft.name || 'Unnamed Object'}
        </h4>
        
        <div className="flex justify-between items-end mb-4">
          <p className={`${isSelected ? 'text-gray-400' : 'text-gray-500'} font-mono text-xs line-clamp-1`}>
            {nft.collectionName || 'Unknown Collection'}
          </p>
          <div className="font-mono text-[10px] bg-void text-white px-1.5 rounded">
            Score: {nft.communityScore > 0 ? `+${nft.communityScore}` : nft.communityScore}
          </div>
        </div>

        <div className={`mt-auto pt-4 border-t-2 border-dashed ${isSelected ? 'border-gray-600' : 'border-gray-300'}`}>
           {isScam ? (
             <div className="bg-hot-pink border-2 border-void rounded-lg p-2 text-center shadow-[2px_2px_0_0_black]">
               <p className="font-bold text-white text-xs uppercase">Recommendation:</p>
               <p className="font-black text-white text-sm">BURN 🔥</p>
             </div>
           ) : (
             <div className="flex justify-between items-center">
                <span className={`px-2 py-0.5 rounded border border-black font-bold text-xs text-void ${nft.status === 'VERIFIED' ? 'bg-acid-green' : 'bg-gray-200'}`}>
                  {nft.status === 'VERIFIED' ? 'SAFE' : 'UNRATED'}
                </span>
                {nft.tradeportUrl && (
                  <a 
                    href={nft.tradeportUrl} 
                    onClick={(e) => e.stopPropagation()} 
                    target="_blank" 
                    className={`font-mono text-xs underline decoration-2 decoration-sui-blue ${isSelected ? 'text-sui-blue' : 'text-void'} hover:text-sui-blue`}
                  >
                    Trade ↗
                  </a>
                )}
             </div>
           )}
        </div>
      </div>
    </div>
  );
}

function Stamp({ status }: { status: string }) {
  if (status === 'VERIFIED') {
    return (
      <div className="bg-acid-green text-void border-2 border-void px-2 py-1 font-black text-xs uppercase tracking-tighter shadow-sm transform -rotate-6">
        OK!
      </div>
    );
  }
  if (status === 'SCAM') {
    return (
      <div className="bg-hot-pink text-white border-2 border-void px-2 py-1 font-black text-xs uppercase tracking-tighter shadow-sm transform rotate-6">
        SCAM
      </div>
    );
  }
  return null;
}