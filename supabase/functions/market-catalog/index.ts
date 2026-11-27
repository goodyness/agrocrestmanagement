import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { authenticateUser, getServiceClient } from '../_shared/auth.ts';

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const db = getServiceClient();
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const wantsAdmin = body?.admin === true;

    let isAdmin = false;
    if (wantsAdmin) {
      const auth = await authenticateUser(req, db);
      if (!auth || !auth.roles.includes('admin')) {
        return respond({ error: 'Administrator access required' }, 403);
      }
      isAdmin = true;
    }

    let productQuery = db
      .from('market_products')
      .select('*')
      .order('created_at', { ascending: false });
    if (!isAdmin) productQuery = productQuery.eq('active', true);

    const { data: products, error: prodErr } = await productQuery;
    if (prodErr) throw prodErr;

    const productList = products || [];
    const productIds = productList.map((p: { id: string }) => p.id);

    let variants: Record<string, unknown>[] = [];
    if (productIds.length > 0) {
      let variantQuery = db.from('market_variants').select('*').in('product_id', productIds);
      if (!isAdmin) variantQuery = variantQuery.eq('active', true);
      const { data: vData, error: vErr } = await variantQuery;
      if (vErr) throw vErr;
      variants = vData || [];
    }

    // Collect unique image paths strictly from authorized catalog rows
    const allPaths = Array.from(
      new Set(
        productList.flatMap((p: { image_paths?: string[] | null; image_path?: string | null }) =>
          p.image_paths?.length ? p.image_paths : p.image_path ? [p.image_path] : [],
        ),
      ),
    );

    const signedMap = new Map<string, string>();
    if (allPaths.length > 0) {
      const { data: signed, error: signErr } = await db.storage
        .from('market-products')
        .createSignedUrls(allPaths, 6 * 3600);
      if (!signErr && signed) {
        for (const item of signed) {
          if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
        }
      }
    }

    const catalog = productList.map((p: Record<string, unknown>) => {
      const paths = (p.image_paths as string[] | null)?.length
        ? (p.image_paths as string[])
        : p.image_path
          ? [p.image_path as string]
          : [];
      const images = paths.map((path) => signedMap.get(path)).filter(Boolean) as string[];
      return {
        ...p,
        images,
        image: images[0],
        variants: variants.filter((v) => v.product_id === p.id),
      };
    });

    return respond({ products: catalog });
  } catch (e) {
    console.error('market-catalog error:', e);
    return respond({ error: 'Unable to load products' }, 500);
  }
});