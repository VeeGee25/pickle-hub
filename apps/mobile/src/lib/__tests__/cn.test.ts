import { cn } from '../cn';

it('joins truthy class names', () => {
  expect(cn('a', false, null, undefined, 'b')).toBe('a b');
});
