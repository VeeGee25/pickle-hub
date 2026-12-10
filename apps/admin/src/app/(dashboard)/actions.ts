'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { actionErrorMessage } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';
import {
  attributeSchema,
  brandSchema,
  categorySchema,
  featureListingSchema,
  firstIssue,
  formObject,
  idSchema,
  removeListingSchema,
  reportUpdateSchema,
  resolveDealSchema,
  restoreListingSchema,
  reviewStatusSchema,
  userStatusSchema,
} from '@/lib/validation';
import type { ActionState } from './action-state';

type DbResult = { error: { code?: string; message: string } | null };

/** The generated RPC types don't model SQL null arguments; null means "new row" / "no value" here. */
function orNull<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}

/**
 * Shared shape of every admin action: check the session is an admin's,
 * validate the form, call one admin_* RPC (which re-checks is_admin() and
 * writes the audit log), then refresh the page.
 */
async function run<S extends z.ZodType>(
  schema: S,
  formData: FormData,
  call: (input: z.infer<S>, supabase: Awaited<ReturnType<typeof createClient>>) => PromiseLike<DbResult>,
  success: string,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { error } = await call(parsed.data, supabase);
  if (error) return { ok: false, message: actionErrorMessage(error) };

  refresh();
  return { ok: true, message: success };
}

export async function setUserStatus(_prev: ActionState, formData: FormData) {
  return run(
    userStatusSchema,
    formData,
    (v, db) => db.rpc('admin_set_user_status', { _user_id: v.id, _status: v.status, _reason: v.reason }),
    'Account updated.',
  );
}

export async function removeListing(_prev: ActionState, formData: FormData) {
  return run(
    removeListingSchema,
    formData,
    (v, db) => db.rpc('admin_remove_listing', { _listing_id: v.id, _reason: v.reason }),
    'Listing removed. The seller was notified.',
  );
}

export async function restoreListing(_prev: ActionState, formData: FormData) {
  return run(
    restoreListingSchema,
    formData,
    (v, db) => db.rpc('admin_restore_listing', { _listing_id: v.id, _note: v.reason }),
    'Listing restored. The seller was notified.',
  );
}

export async function setListingFeatured(_prev: ActionState, formData: FormData) {
  return run(
    featureListingSchema,
    formData,
    (v, db) => db.rpc('admin_set_listing_featured', { _listing_id: v.id, _featured: v.featured }),
    'Saved.',
  );
}

export async function updateReport(_prev: ActionState, formData: FormData) {
  return run(
    reportUpdateSchema,
    formData,
    (v, db) => db.rpc('admin_update_report', { _report_id: v.id, _status: v.status, _note: v.reason }),
    'Report updated.',
  );
}

export async function setReviewStatus(_prev: ActionState, formData: FormData) {
  return run(
    reviewStatusSchema,
    formData,
    (v, db) => db.rpc('admin_set_review_status', { _review_id: v.id, _status: v.status, _reason: v.reason }),
    'Review updated.',
  );
}

export async function resolveDeal(_prev: ActionState, formData: FormData) {
  return run(
    resolveDealSchema,
    formData,
    (v, db) => db.rpc('admin_resolve_transaction', { _transaction_id: v.id, _outcome: v.outcome, _note: v.reason }),
    'Deal closed. Both people were notified.',
  );
}

export async function saveCategory(_prev: ActionState, formData: FormData) {
  return run(
    categorySchema,
    formData,
    (v, db) =>
      db.rpc('admin_save_category', {
        _id: orNull(v.id),
        _slug: v.slug,
        _name: v.name,
        _icon: v.icon,
        _sort_order: v.sort_order,
        _is_active: v.is_active,
      }),
    'Category saved.',
  );
}

export async function saveAttribute(_prev: ActionState, formData: FormData) {
  return run(
    attributeSchema,
    formData,
    (v, db) =>
      db.rpc('admin_save_category_attribute', {
        _id: orNull(v.id),
        _category_id: v.category_id,
        _key: v.key,
        _label: v.label,
        _type: v.type,
        _options: v.type === 'select' ? v.options : null,
        _unit: v.unit,
        _min_value: orNull(v.min_value),
        _max_value: orNull(v.max_value),
        _is_required: v.is_required,
        _is_filterable: v.is_filterable,
        _sort_order: v.sort_order,
      }),
    'Attribute saved.',
  );
}

export async function deleteAttribute(_prev: ActionState, formData: FormData) {
  return run(
    idSchema,
    formData,
    (v, db) => db.rpc('admin_delete_category_attribute', { _id: v.id }),
    'Attribute deleted.',
  );
}

export async function saveBrand(_prev: ActionState, formData: FormData) {
  return run(
    brandSchema,
    formData,
    (v, db) => db.rpc('admin_save_brand', { _id: orNull(v.id), _name: v.name, _is_active: v.is_active }),
    'Brand saved.',
  );
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
