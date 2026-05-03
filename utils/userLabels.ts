import type { User } from '../types';
import { UserRole } from '../types';

export const getUserDisplayName = (user: Pick<User, 'name' | 'role'>) => {
  if (user.role === UserRole.ADMIN && user.name === 'Test Admin') {
    return 'Админ платформы';
  }
  return user.name;
};
