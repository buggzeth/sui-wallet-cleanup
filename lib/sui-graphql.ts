// --- START OF FILE lib/sui-graphql.ts ---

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

        if (type.includes('::personal_kiosk::PersonalKioskCap')) {
          const actualKioskId = json.cap?.for;
          if (actualKioskId) kioskIds.push(actualKioskId);
          return; 
        }

        if (isSystemObject(type)) return;

        const nft = mapToSuiNFT(node.address, type, json);
        if (nft.imageUrl || type.includes('::suins_registration::')) {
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
                if (isSystemObject(content.type?.repr || '')) return;

                const nft = mapToSuiNFT(
                  item.value.address, 
                  content.type?.repr, 
                  content.json
                );
                
                // Allow image-less items if they are recognized types (like names)
                if (nft.imageUrl || nft.type.includes('::suins_registration::')) {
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
  
  if (type.endsWith('Cap') || type.endsWith('Cap>')) return true;
  return IGNORED.some(t => type.includes(t));
}

function mapToSuiNFT(id: string, type: string, json: any): SuiNFT {
  const packageId = type.split('::')[0] || '0x0';
  
  // 1. Extract raw URL
  let rawUrl = 
    json.image_url || 
    json.url || 
    json.img_url || 
    (json.display ? json.display.image_url : null) || 
    null;

  if (rawUrl) {
    if (rawUrl.startsWith('ipfs://')) {
      rawUrl = rawUrl.replace('ipfs://', 'https://ipfs.io/ipfs/');
    } else if (!rawUrl.startsWith('http') && (rawUrl.startsWith('Qm') || rawUrl.startsWith('bafy'))) {
      rawUrl = `https://ipfs.io/ipfs/${rawUrl}`;
    }
  }

  // 2. Extract Name (Enhanced)
  let name = 
    json.name || 
    json.title || 
    (type.split('::')[2] || 'Unknown Object').split('<')[0];

  // Specific check for SuiNS
  if (type.includes('::suins_registration::')) {
    const domain = json.domain_name || json.domain || name;
    // Append .sui if missing
    if (domain && !domain.endsWith('.sui')) {
      name = `${domain}.sui`;
    } else {
      name = domain;
    }
    // Suins usually doesn't have an image, use a placeholder logic in frontend or keep null
  }

  return {
    objectId: id,
    packageId: packageId,
    type: type,
    name: name,
    imageUrl: rawUrl, 
    description: json.description || null
  };
}