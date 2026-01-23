import { NextResponse } from 'next/server';
import { verifyPersonalMessageSignature } from '@mysten/sui/verify';
import { fromBase64 } from '@mysten/sui/utils';
import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';
import { createClient } from '@supabase/supabase-js';

// MAINNET: Initialization moved inside handler to prevent build-time crashes
export async function POST(req: Request) {
  try {
    // 1. Initialize Supabase (Lazy load)
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } }
    );

    // 2. Initialize Sui Client (Mainnet)
    const suiClient = new SuiClient({ url: getFullnodeUrl('mainnet') });

    const body = await req.json();
    const { signedBytes, signature, voterAddress, objectType, voteValue, collectionName } = body;

    let messageBytes: Uint8Array;
    try {
      messageBytes = fromBase64(signedBytes);
    } catch (e) {
      return NextResponse.json({ error: 'Invalid Base64 format' }, { status: 400 });
    }

    try {
      const parsedPublicKey = await verifyPersonalMessageSignature(
        messageBytes,
        signature,
        { 
          client: suiClient, 
          address: voterAddress 
        }
      );

      if (parsedPublicKey.toSuiAddress() !== voterAddress) {
        return NextResponse.json({ error: 'Address mismatch' }, { status: 401 });
      }
    } catch (verError: any) {
      console.error("Verification Error:", verError);
      return NextResponse.json({ 
        error: `Signature Verification Failed: ${verError.message}`
      }, { status: 401 });
    }

    try {
      const messageText = new TextDecoder().decode(messageBytes);
      const timestampRegex = /TS:\s(\d+)/;
      const match = messageText.match(timestampRegex);
      if (match) {
        const signedTime = parseInt(match[1]);
        const age = Date.now() - signedTime;
        if (age > (60 * 60 * 1000)) {
           return NextResponse.json({ error: 'Session expired' }, { status: 401 });
        }
      }
    } catch (e) {
      // Ignore timestamp parsing errors
    }

    try {
      const packageId = objectType.split('::')[0];
      
      await supabase.from('collections').upsert({
        object_type: objectType,
        package_id: packageId,
        community_score: 0,
        status: 'UNRATED',
        name: collectionName || 'Unknown Collection'
      }, { onConflict: 'object_type', ignoreDuplicates: true });

    } catch (dbPrepError) {
      console.error("Failed to pre-seed collection:", dbPrepError);
    }

    const { error } = await supabase.rpc('handle_vote', {
      _object_type: objectType,
      _voter_address: voterAddress,
      _vote_value: voteValue,
      _collection_name: collectionName || 'Unknown Collection'
    });

    if (error) {
        console.error("DB RPC Error:", error);
        return NextResponse.json({ 
          error: `Database Error: ${error.message}` 
        }, { status: 500 });
    }

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('Server Fatal:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}