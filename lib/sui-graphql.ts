import { GraphQLClient, gql } from 'graphql-request';

const SUI_GRAPHQL_URL = 'https://graphql.testnet.sui.io/graphql';
const client = new GraphQLClient(SUI_GRAPHQL_URL);

export interface SuiNFT {
  objectId: string;
  packageId: string;
  type: string;
  name?: string;
  imageUrl?: string;
  description?: string;
}

// 1. Scan Objects
const SCAN_OBJECTS_QUERY = gql`
  query ScanObjects($owner: SuiAddress!, $cursor: String) {
    address(address: $owner) {
      objects(first: 50, after: $cursor) { 
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          address
          contents {
            type { repr }
            json
          }
        }
      }
    }
  }
`;

// 2. Inspect Kiosk Contents
const INSPECT_KIOSK_QUERY = gql`
  query InspectKiosk($kioskId: SuiAddress!) {
    object(address: $kioskId) {
      dynamicFields(first: 50) {
        nodes {
          name {
            type { repr }
          }
          value {
            ... on MoveObject {
              address
              contents {
                type { repr }
                json
              }
            }
          }
        }
      }
    }
  }
`;

export async function fetchWalletNFTs(ownerAddress: string): Promise<SuiNFT[]> {
  const allNFTs: SuiNFT[] = [];
  
  try {
    let hasNextPage = true;
    let cursor: string | null = null;
    let kioskIds: string[] = [];

    // --- STEP 1: SCAN LOOSE OBJECTS & FIND KIOSKS ---
    while (hasNextPage && kioskIds.length < 50) {
      const data: any = await client.request(SCAN_OBJECTS_QUERY, { owner: ownerAddress, cursor });
      const objects = data.address?.objects;
      if (!objects) break;

      objects.nodes.forEach((node: any) => {
        const type = node.contents?.type?.repr || '';
        const json = node.contents?.json || {};

        // 1. PRIORITY CHECK: Capture Kiosks BEFORE filtering "Caps"
        if (type.includes('::personal_kiosk::PersonalKioskCap')) {
          const actualKioskId = json.cap?.for;
          if (actualKioskId) kioskIds.push(actualKioskId);
          return; // Done with this node
        }

        // 2. FILTER: Now safely remove other System Objects / Caps
        if (isSystemObject(type)) return;

        // 3. PROCESS: Loose NFT
        const nft = mapToSuiNFT(node.address, type, json);
        if (nft.imageUrl) {
          allNFTs.push(nft);
        }
      });

      hasNextPage = objects.pageInfo.hasNextPage;
      cursor = objects.pageInfo.endCursor;
    }

    // --- STEP 2: HARVEST KIOSKS ---
    const chunkSize = 5;
    for (let i = 0; i < kioskIds.length; i += chunkSize) {
      const chunk = kioskIds.slice(i, i + chunkSize);
      
      await Promise.all(chunk.map(async (kioskId) => {
        try {
          const kioskData: any = await client.request(INSPECT_KIOSK_QUERY, { kioskId });
          const items = kioskData.object?.dynamicFields?.nodes || [];

          items.forEach((item: any) => {
            const fieldType = item.name?.type?.repr || '';
            if (fieldType.includes('OwnerMarker')) return;
            
            if (item.value && item.value.address) {
              const content = item.value.contents;
              if (content) {
                // Ensure the item INSIDE the kiosk isn't system junk
                if (isSystemObject(content.type?.repr || '')) return;

                const nft = mapToSuiNFT(
                  item.value.address, 
                  content.type?.repr, 
                  content.json
                );
                
                if (nft.imageUrl) {
                  allNFTs.push(nft);
                }
              }
            }
          });
        } catch (e) {
          console.warn(`[Sui-Clean] Failed to read Kiosk ${kioskId}`);
        }
      }));
    }

    return allNFTs;

  } catch (error) {
    console.error("[Sui-Clean] Error:", error);
    return [];
  }
}

// Helper: Defines what constitutes "Junk"
function isSystemObject(type: string): boolean {
  const IGNORED = [
    '::coin::Coin', 
    '::package::', 
    '::transfer_policy::', 
    '::display::',
    '::admin_cap::',
    '::registry::',
    '::hero::Hero'
  ];
  
  // Filter generic Capabilities (Administrative keys), 
  // BUT NOT PersonalKioskCap (checked previously in main loop)
  if (type.endsWith('Cap') || type.endsWith('Cap>')) return true;

  return IGNORED.some(t => type.includes(t));
}

// Helper: Maps raw data to clean UI format + Fixes IPFS 404s
function mapToSuiNFT(id: string, type: string, json: any): SuiNFT {
  const packageId = type.split('::')[0] || '0x0';
  
  // 1. Extract raw URL
  let rawUrl = 
    json.image_url || 
    json.url || 
    json.img_url || 
    (json.display ? json.display.image_url : null) || 
    null;

  // 2. Fix IPFS Links (Prevents 404s in console)
  if (rawUrl) {
    if (rawUrl.startsWith('ipfs://')) {
      rawUrl = rawUrl.replace('ipfs://', 'https://ipfs.io/ipfs/');
    } 
    // If it looks like a CID but has no protocol, assume IPFS
    else if (!rawUrl.startsWith('http') && (rawUrl.startsWith('Qm') || rawUrl.startsWith('bafy'))) {
      rawUrl = `https://ipfs.io/ipfs/${rawUrl}`;
    }
  }

  // 3. Extract Name
  const name = 
    json.name || 
    json.title || 
    json.domain_name || // Special case for SuiNS
    (type.split('::')[2] || 'Unknown Object').split('<')[0];

  return {
    objectId: id,
    packageId: packageId,
    type: type,
    name: name,
    imageUrl: rawUrl, 
    description: json.description || null
  };
}