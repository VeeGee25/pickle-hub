import { StateForm } from '@/components/ActionForm';
import { Field, inputClass } from '@/components/ui';
import { saveAttribute, saveBrand, saveCategory } from '../actions';
import { CATEGORY_ICON_KEYS } from './icons';

type Category = { id: string; slug: string; name: string; icon: string; sort_order: number; is_active: boolean };

export function CategoryForm({ category }: { category?: Category }) {
  return (
    <StateForm action={saveCategory} submitLabel={category ? 'Save category' : 'Add category'}>
      <input type="hidden" name="id" value={category?.id ?? ''} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <input name="name" required maxLength={40} defaultValue={category?.name} className={inputClass} />
        </Field>
        <Field label="Slug" hint="Lowercase letters, numbers and dashes. Changing it breaks old links.">
          <input
            name="slug"
            required
            maxLength={40}
            pattern="[a-z0-9\-]{2,40}"
            defaultValue={category?.slug}
            className={inputClass}
          />
        </Field>
        <Field label="Icon" hint="Icons the app can draw. Others show a tag.">
          <select name="icon" defaultValue={category?.icon ?? 'tag'} className={inputClass}>
            {CATEGORY_ICON_KEYS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sort order" hint="Lower numbers come first.">
          <input
            name="sort_order"
            type="number"
            step={1}
            defaultValue={category?.sort_order ?? 0}
            className={inputClass}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={category?.is_active ?? true} />
        Active (shown in the app; inactive categories can&apos;t be picked for new listings)
      </label>
    </StateForm>
  );
}

type Attribute = {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  options: unknown;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  is_required: boolean;
  is_filterable: boolean;
  sort_order: number;
};

export function AttributeForm({ categoryId, attribute }: { categoryId: string; attribute?: Attribute }) {
  const options = Array.isArray(attribute?.options) ? (attribute.options as string[]).join('\n') : '';
  return (
    <StateForm action={saveAttribute} submitLabel={attribute ? 'Save attribute' : 'Add attribute'}>
      <input type="hidden" name="id" value={attribute?.id ?? ''} />
      <input type="hidden" name="category_id" value={categoryId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Label">
          <input name="label" required maxLength={60} defaultValue={attribute?.label} className={inputClass} />
        </Field>
        <Field label="Key" hint={attribute ? 'Can’t change after creation.' : 'e.g. core_thickness'}>
          <input
            name="key"
            required
            maxLength={40}
            pattern="[a-z][a-z0-9_]{1,39}"
            defaultValue={attribute?.key}
            readOnly={Boolean(attribute)}
            className={`${inputClass} ${attribute ? 'bg-background text-muted' : ''}`}
          />
        </Field>
        <Field label="Type" hint={attribute ? 'Can’t change after creation.' : undefined}>
          {attribute ? (
            <>
              <input type="hidden" name="type" value={attribute.type} />
              <input value={attribute.type} readOnly className={`${inputClass} bg-background text-muted`} />
            </>
          ) : (
            <select name="type" defaultValue="text" className={inputClass}>
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="select">Choice list</option>
              <option value="boolean">Yes / no</option>
            </select>
          )}
        </Field>
        <Field label="Choices (choice lists only)" hint="One per line.">
          <textarea name="options" rows={3} defaultValue={options} className={inputClass} />
        </Field>
        <Field label="Unit (optional)" hint="e.g. mm, oz, in">
          <input name="unit" maxLength={10} defaultValue={attribute?.unit ?? ''} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Min (numbers)">
            <input
              name="min_value"
              type="number"
              step="any"
              defaultValue={attribute?.min_value ?? ''}
              className={inputClass}
            />
          </Field>
          <Field label="Max (numbers)">
            <input
              name="max_value"
              type="number"
              step="any"
              defaultValue={attribute?.max_value ?? ''}
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Sort order">
          <input
            name="sort_order"
            type="number"
            step={1}
            defaultValue={attribute?.sort_order ?? 0}
            className={inputClass}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_required" defaultChecked={attribute?.is_required ?? false} />
          Required when listing
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_filterable" defaultChecked={attribute?.is_filterable ?? false} />
          Show as a search filter
        </label>
      </div>
    </StateForm>
  );
}

export function BrandForm({ brand }: { brand?: { id: string; name: string; is_active: boolean } }) {
  return (
    <StateForm action={saveBrand} submitLabel={brand ? 'Save' : 'Add brand'} className="sm:flex-row sm:items-end">
      <input type="hidden" name="id" value={brand?.id ?? ''} />
      <Field label={brand ? 'Name' : 'New brand'}>
        <input name="name" required maxLength={50} defaultValue={brand?.name} className={inputClass} />
      </Field>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={brand?.is_active ?? true} />
        Active
      </label>
    </StateForm>
  );
}
