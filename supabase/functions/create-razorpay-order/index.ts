// Supabase Edge Function: Server-Side Price Calculation & Razorpay Order Creation
// Deploy: supabase functions deploy create-razorpay-order
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || '*').split(',');

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '*';
  const corsHeaders = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const rzpKeyId = Deno.env.get('RAZORPAY_KEY_ID')!;
    const rzpKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;

    if (!supabaseUrl || !serviceRoleKey || !rzpKeyId || !rzpKeySecret) {
      return new Response(JSON.stringify({ error: 'Server payment configuration incomplete' }), { status: 500, headers: corsHeaders });
    }

    const { items, customerName, phone } = await req.json();
    if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
      return new Response(JSON.stringify({ error: 'Invalid cart items' }), { status: 400, headers: corsHeaders });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const ids = items.map((i: { id: string }) => String(i.id));
    const { data: dbProducts, error: dbErr } = await supabase
      .from('products')
      .select('id, name, price, in_stock')
      .in('id', ids);

    if (dbErr || !dbProducts?.length) {
      return new Response(JSON.stringify({ error: 'Products not found in trusted catalog' }), { status: 400, headers: corsHeaders });
    }

    let serverTotalINR = 0;
    const summaryParts: string[] = [];
    for (const item of items) {
      const qty = Math.max(1, Math.min(10, parseInt(String(item.quantity || 1), 10)));
      const matched = dbProducts.find((p) => p.id === item.id);
      if (!matched || matched.in_stock === false) {
        return new Response(JSON.stringify({ error: `Item unavailable: ${item.id}` }), { status: 400, headers: corsHeaders });
      }
      serverTotalINR += Number(matched.price) * qty;
      summaryParts.push(`${matched.name} (${String(item.size || 'L').slice(0, 4)} x ${qty})`);
    }

    const amountPaise = Math.round(serverTotalINR * 100);
    const authHeader = 'Basic ' + btoa(`${rzpKeyId}:${rzpKeySecret}`);
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: 'bs_' + Date.now(),
      }),
    });

    const rzpOrder = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(JSON.stringify({ error: 'Payment gateway order creation failed' }), { status: 502, headers: corsHeaders });
    }

    await supabase.from('orders').insert({
      order_id: rzpOrder.id,
      customer_name: String(customerName || 'Customer').slice(0, 100),
      phone: String(phone || '').slice(0, 20),
      items_summary: summaryParts.join(', '),
      total: serverTotalINR,
      payment_method: 'Razorpay',
      payment_status: 'Pending',
      delivery_status: 'Processing',
      source: 'Website',
    });

    return new Response(JSON.stringify({
      razorpayOrderId: rzpOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: rzpKeyId,
    }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: corsHeaders });
  }
});
