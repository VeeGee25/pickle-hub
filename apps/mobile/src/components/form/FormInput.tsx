import { forwardRef } from 'react';
import type { TextInputInstance } from 'react-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Input, type InputProps } from '@/components/ui';

type FormInputProps<T extends FieldValues> = Omit<InputProps, 'value' | 'onChangeText' | 'error'> & {
  control: Control<T>;
  name: FieldPath<T>;
};

function FormInputInner<T extends FieldValues>(
  { control, name, ...props }: FormInputProps<T>,
  ref: React.Ref<TextInputInstance>,
) {
  const { field, fieldState } = useController({ control, name });
  return (
    <Input
      ref={ref}
      value={field.value ?? ''}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      error={fieldState.error?.message}
      {...props}
    />
  );
}

/** Text input bound to react-hook-form; shows the field's Zod error message. */
export const FormInput = forwardRef(FormInputInner) as <T extends FieldValues>(
  props: FormInputProps<T> & { ref?: React.Ref<TextInputInstance> },
) => ReturnType<typeof FormInputInner>;
