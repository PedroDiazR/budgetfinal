// src/hooks/useAuth.ts
'use client';

import { useAuthContext } from '@/components/AuthProvider';

export const useAuth = () => {
  return useAuthContext();
};
