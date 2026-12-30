// Supabase Edge Function: Razorpay Payment Signature Verification
// Deploy: supabase functions deploy verify-razorpay-payment
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || '*').split(',');

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '*';
  const corsHeaders = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const rzpSecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: 'Missing payment verification fields' }), { status: 400, headers: corsHeaders });
    }

    const expected = await hmacSha256Hex(rzpSecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (!constantTimeEqual(expected, String(razorpay_signature))) {
      return new Response(JSON.stringify({ error: 'Invalid payment signature' }), { status: 403, headers: corsHeaders });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: existing } = await supabase
      .from('orders')
      .select('payment_status')
      .eq('order_id', razorpay_order_id)
      .single();

    if (existing?.payment_status === 'Paid') {
      return new Response(JSON.stringify({ ok: true, duplicate: true }), { status: 200, headers: corsHeaders });
    }

    await supabase
      .from('orders')
      .update({ payment_status: 'Paid', payment_method: 'Razorpay' })
      .eq('order_id', razorpay_order_id);

    await supabase.from('security_audit_logs').insert({
      event_type: 'PAYMENT_VERIFIED',
      actor: 'razorpay_verifier',
      details: { order_id: razorpay_order_id, payment_id: razorpay_payment_id },
    });

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: corsHeaders });
  } catch {
    return new Response(JSON.stringify({ error: 'Verification failed' }), { status: 500, headers: corsHeaders });
  }
});
