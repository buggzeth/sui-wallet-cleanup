'use client';

import { ConnectModal, useCurrentAccount, useDisconnectWallet, useAccounts, useSwitchAccount, useResolveSuiNSName } from '@mysten/dapp-kit';
import { formatAddress } from '@mysten/sui/utils';
import { useState } from 'react';
import Link from 'next/link';

export function WalletConnect() {
  const account = useCurrentAccount();
  const { mutate: disconnect } = useDisconnectWallet();
  const accounts = useAccounts();
  const { mutate: switchAccount } = useSwitchAccount();
  const [isOpen, setIsOpen] = useState(false);
  
  const { data: domain } = useResolveSuiNSName(account?.address || null);
  const displayName = domain || (account ? formatAddress(account.address) : '');

  // Removed 'bg-void text-white' from base style to allow specific color overrides
  const btnStyle = "flex items-center justify-center font-mono font-bold border-2 border-void rounded-lg shadow-neo-sm transition-all active:translate-y-[2px] active:shadow-none";

  if (!account) {
    return (
      <div className="flex gap-2">
         {/* Unconnected state: Default Black/White */}
         <Link href="/documentation" className={`${btnStyle} bg-void text-white w-10 h-10 text-lg`}>?</Link>
         <ConnectModal
            trigger={
              <button className={`${btnStyle} bg-void text-white px-4 py-2 text-sm hover:bg-gray-800`}>
                CONNECT
              </button>
            }
          />
      </div>
    );
  }

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={`
          ${btnStyle} 
          h-10 min-w-[42px] px-0 sm:px-4 
          /* Mobile: Acid Green background for visibility */
          bg-acid-green text-void hover:bg-lime-400
          /* Desktop: Revert to Black background */
          sm:bg-void sm:text-white sm:hover:bg-gray-800
        `}
      >
        <span className="block sm:hidden text-lg leading-none">👤</span>
        <span className="hidden sm:flex items-center gap-2 text-xs">
          {displayName}
          <span className="text-[10px]">▼</span>
        </span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-56 bg-paper border-3 border-void shadow-neo rounded-xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100">
            <div className="bg-acid-green p-2 border-b-2 border-void">
              <div className="text-[10px] font-black uppercase text-void tracking-wider">Connected As</div>
              <div className="font-mono text-xs font-bold truncate text-void">{displayName}</div>
            </div>
            
            <div className="p-2 flex flex-col gap-1">
              <Link 
                href="/documentation"
                onClick={() => setIsOpen(false)}
                className="text-left px-2 py-2 text-xs font-mono font-bold hover:bg-off-white rounded border border-transparent hover:border-void transition-colors flex justify-between items-center group text-void"
              >
                DOCUMENTATION
                <span className="opacity-0 group-hover:opacity-100 transition-opacity">→</span>
              </Link>
              
              <div className="h-px bg-gray-200 my-1" />

              {accounts.length > 1 && (
                <>
                  <div className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase">Switch Account</div>
                  {accounts.map((acc) => (
                    <button
                      key={acc.address}
                      onClick={() => { switchAccount({ account: acc }); setIsOpen(false); }}
                      className={`text-left w-full px-2 py-2 text-xs font-mono truncate rounded hover:bg-off-white border border-transparent hover:border-void transition-colors text-void ${account.address === acc.address ? 'bg-off-white border-gray-200' : ''}`}
                    >
                      {formatAddress(acc.address)}
                    </button>
                  ))}
                  <div className="h-px bg-gray-200 my-1" />
                </>
              )}
              
              <button
                onClick={() => { disconnect(); setIsOpen(false); }}
                className="w-full text-left px-2 py-2 text-xs font-mono font-black text-hot-pink hover:bg-red-50 rounded border border-transparent hover:border-hot-pink transition-all uppercase"
              >
                Disconnect
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}