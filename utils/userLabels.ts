import type { User } from '../types';
import { UserRole } from '../types';

export const getUserDisplayName = (user: Pick<User, 'name' | 'role'>) => {
  if (user.role === UserRole.ADMIN && user.name === 'Test Admin') {
    return 'Админ платформы';
  }
  if (user.role === UserRole.MODERATOR && user.name === 'Test Moderator') {
    return 'Модератор платформы';
  }
  if (user.role === UserRole.VOLUNTEER && (user.name === 'Test Volunteer' || user.name === 'Test')) {
    return 'Тимур Волков';
  }
  return user.name;
};
