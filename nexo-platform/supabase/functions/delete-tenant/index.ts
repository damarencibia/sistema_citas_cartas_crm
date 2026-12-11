import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

type StorageEntry = { name: string; id: string | null };

async function listStoragePrefix(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  bucket: string,
  prefix: string,
  acc: string[] = [],
): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .list(prefix, { limit: 1000, offset: 0, sortBy: { column: 'name', order: 'asc' } });
  if (error) throw new Error(`storage list ${bucket}/${prefix}: ${error.message}`);

  for (const entry of data as StorageEntry[]) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) {
      await listStoragePrefix(supabase, bucket, path, acc);
    } else {
      acc.push(path);
    }
  }
  return acc;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const anonSupabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: caller }, error: callerError } = await anonSupabase.auth.getUser();
    if (callerError || !caller) {
      return new Response(
        JSON.stringify({ error: 'Not authenticated' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Solo el super_admin sin tenant (cuenta "modo Dios") puede borrar tenants.
    const { data: callerProfile } = await supabase
      .from('users')
      .select('role, tenant_id')
      .eq('supabase_user_id', caller.id)
      .maybeSingle();

    if (!callerProfile || callerProfile.role !== 'super_admin' || callerProfile.tenant_id) {
      return new Response(
        JSON.stringify({ error: 'Only the platform super_admin can delete tenants' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const body = await req.json();
    const tenantId = body?.tenant_id as string | undefined;
    const confirmText = (body?.confirm_text as string | undefined) ?? '';

    if (!tenantId) {
      return new Response(
        JSON.stringify({ error: 'tenant_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .select('id, slug, name')
      .eq('id', tenantId)
      .is('deleted_at', null)
      .maybeSingle();

    if (tenantError || !tenant) {
      return new Response(
        JSON.stringify({ error: 'Tenant not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Confirmación escrita exacta (también la revalida el RPC en BD).
    if (confirmText.trim().toLowerCase() !== `borrar ${tenant.slug}`.toLowerCase()) {
      return new Response(
        JSON.stringify({ error: `Confirmación inválida: escribe exactamente "Borrar ${tenant.slug}"` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 1) Storage: archivos del tenant (prefijo {tenant_id}/ en cada bucket).
    let storageObjectsDeleted = 0;
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    if (bucketsError) throw new Error(`storage listBuckets: ${bucketsError.message}`);

    for (const bucket of buckets ?? []) {
      const paths = await listStoragePrefix(supabase, bucket.id, tenantId);
      for (let i = 0; i < paths.length; i += 100) {
        const chunk = paths.slice(i, i + 100);
        const { error: removeError } = await supabase.storage.from(bucket.id).remove(chunk);
        if (removeError) throw new Error(`storage remove ${bucket.id}: ${removeError.message}`);
        storageObjectsDeleted += chunk.length;
      }
    }

    // 2) BD + Auth: RPC transaccional (borra cuentas Auth, todas las filas
    //    del tenant y el tenant; deja auditoría con tenant_id NULL).
    const { data: result, error: rpcError } = await supabase.rpc('platform_delete_tenant', {
      p_tenant_id: tenantId,
      p_confirm_text: confirmText,
    });

    if (rpcError) {
      return new Response(
        JSON.stringify({ error: rpcError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        ...(result as Record<string, unknown>),
        storage_objects_deleted: storageObjectsDeleted,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
