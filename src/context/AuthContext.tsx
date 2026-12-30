'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { User, Donor, UserRole } from '@/lib/types';
import { db } from '@/lib/db';

export interface DemoPersona {
  id: string;
  name: string;
  role: UserRole;
  description: string;
  avatar: string;
  badge?: string;
}

export const DEMO_PERSONAS: DemoPersona[] = [];

interface AuthContextType {
  currentUser: User | null;
  currentDonor: Donor | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginAsPersona: (personaId: string) => void;
  loginAsGuest: () => void;
  login: (email: string, role?: UserRole) => boolean;
  register: (userData: Partial<User>, donorData?: Partial<Donor>) => User;
  logout: () => void;
  refreshUserData: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PENDING_ROLE_KEY = 'lifelink_pending_role';
const PENDING_PROFILE_KEY = 'lifelink_pending_profile';
const HAS_SUPABASE_ENV = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
);

function SupabaseSync({
  onSync,
  onRegisterSignOut,
}: {
  onSync: (user: User | null, donor: Donor | null, loading: boolean) => void;
  onRegisterSignOut: (fn: () => void) => void;
}) {
  useEffect(() => {
    const supabase = createClient();

    onRegisterSignOut(() => {
      supabase.auth.signOut().catch(() => {});
    });

    const syncUser = async (authUser: SupabaseUser | null) => {
      if (!authUser) {
        onSync(null, null, false);
        return;
      }

      const storedRole =
        typeof window !== 'undefined'
          ? (localStorage.getItem(PENDING_ROLE_KEY) as UserRole | null)
          : null;

      let pendingProfile: Record<string, any> | null = null;
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(PENDING_PROFILE_KEY);
          if (raw) pendingProfile = JSON.parse(raw);
        } catch {}
      }

      // Fetch existing profile from Supabase
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      const resolvedRole: UserRole =
        (existingProfile?.role as UserRole | undefined) ||
        (pendingProfile?.role as UserRole | undefined) ||
        storedRole ||
        'recipient';

      const email = authUser.email || existingProfile?.email || '';
      const phone =
        pendingProfile?.phone ||
        existingProfile?.phone ||
        authUser.phone ||
        (authUser.user_metadata?.phone as string) ||
        '';
      const fullName =
        pendingProfile?.full_name ||
        existingProfile?.name ||
        (authUser.user_metadata?.full_name as string) ||
        (authUser.user_metadata?.name as string) ||
        email.split('@')[0] ||
        'LifeLink User';

      // Ensure profile row in Supabase reflects resolved role/name/phone
      const { data: upsertedProfile } = await supabase
        .from('profiles')
        .upsert(
          {
            id: authUser.id,
            name: fullName,
            email,
            phone,
            role: resolvedRole,
            profile_image:
              (authUser.user_metadata?.avatar_url as string) ||
              existingProfile?.profile_image ||
              null,
            verification_status: authUser.email_confirmed_at ? 'Verified' : 'Unverified',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('*')
        .maybeSingle();

      const userObj: User = {
        id: authUser.id,
        name: upsertedProfile?.name || fullName,
        email,
        phone: upsertedProfile?.phone || phone,
        role: (upsertedProfile?.role as UserRole) || resolvedRole,
        profile_image: upsertedProfile?.profile_image || undefined,
        verification_status: upsertedProfile?.verification_status || 'Verified',
        created_at: upsertedProfile?.created_at || authUser.created_at || new Date().toISOString(),
        updated_at: upsertedProfile?.updated_at || new Date().toISOString(),
      };

      // Look up donor profile in Supabase first, then local fallback
      const { data: supaDonor } = await supabase
        .from('donors')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      let resolvedDonor: Donor | null = (supaDonor as Donor | null) || null;

      if (!resolvedDonor && resolvedRole === 'donor') {
        const donorPayload = {
          user_id: authUser.id,
          name: fullName,
          email,
          phone,
          blood_group: pendingProfile?.blood_group || 'O+',
          city: pendingProfile?.city || 'New Delhi',
          area: pendingProfile?.area || pendingProfile?.state || '',
          pin_code: pendingProfile?.pin_code || '',
          date_of_birth: pendingProfile?.date_of_birth || '1995-01-01',
          gender: pendingProfile?.gender || 'Prefer not to say',
          availability: pendingProfile?.availability || 'Available',
          verification_status: 'Verified',
          total_donations: 0,
          visibility: 'Public',
          emergency_ready: true,
          bio: pendingProfile?.rare_blood_type
            ? `Rare Blood Type: ${pendingProfile.rare_blood_type}`
            : 'Verified voluntary blood donor ready to help in emergencies.',
          latitude: 28.6139,
          longitude: 77.209,
        };

        const { data: insertedDonor } = await supabase
          .from('donors')
          .insert(donorPayload)
          .select('*')
          .maybeSingle();

        resolvedDonor =
          (insertedDonor as Donor | null) ||
          db.createDonor({
            ...donorPayload,
            blood_group: donorPayload.blood_group,
            availability: donorPayload.availability,
            verification_status: 'Verified',
            visibility: 'Public',
          });
      }

      if (
        resolvedRole === 'recipient' &&
        pendingProfile?.patient_name &&
        pendingProfile?.hospital &&
        typeof window !== 'undefined'
      ) {
        const syncKey = `lifelink_req_synced_${authUser.id}_${pendingProfile.patient_name}_${pendingProfile.required_date || ''}`;
        if (!localStorage.getItem(syncKey)) {
          try {
            await supabase.from('blood_requests').insert({
              requester_id: authUser.id,
              requester_name: fullName,
              requester_phone: phone,
              patient_name: pendingProfile.patient_name,
              blood_group: pendingProfile.blood_group || 'O+',
              quantity_units: pendingProfile.quantity_units || 1,
              required_by: pendingProfile.required_date
                ? new Date(pendingProfile.required_date).toISOString()
                : new Date(Date.now() + 86400000).toISOString(),
              hospital: pendingProfile.hospital,
              city: pendingProfile.city || 'New Delhi',
              area: pendingProfile.area || pendingProfile.state || '',
              pin_code: pendingProfile.pin_code || '',
              urgency: pendingProfile.urgency || 'Urgent',
              contact_number: phone,
              notes: pendingProfile.notes || '',
              prescription_file_name: pendingProfile.prescription_file_name || null,
              prescription_file_url: pendingProfile.prescription_file_url || null,
              is_emergency_sos: pendingProfile.urgency === 'Critical',
            });
            localStorage.setItem(syncKey, '1');
          } catch {}
        }
      }

      onSync(userObj, resolvedDonor, false);
    };

    supabase.auth.getUser().then(({ data }) => {
      syncUser(data.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [onSync, onRegisterSignOut]);

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentDonor, setCurrentDonor] = useState<Donor | null>(null);
  const [isLoading, setIsLoading] = useState(HAS_SUPABASE_ENV);
  const [signOutFn, setSignOutFn] = useState<(() => void) | null>(null);

  const handleSync = React.useCallback((user: User | null, donor: Donor | null, loading: boolean) => {
    setCurrentUser(user);
    setCurrentDonor(donor);
    setIsLoading(loading);
  }, []);

  const handleRegisterSignOut = React.useCallback((fn: () => void) => {
    setSignOutFn(() => fn);
  }, []);

  const loginAsPersona = () => {};

  const loginAsGuest = () => {
    setCurrentUser(null);
    setCurrentDonor(null);
  };

  const login = (email: string, role?: UserRole): boolean => {
    if (role && typeof window !== 'undefined') {
      localStorage.setItem(PENDING_ROLE_KEY, role);
    }
    const found = db.getUserByEmail(email);
    if (found) {
      setCurrentUser(found);
      const donor = db.getDonorByUserId(found.id);
      setCurrentDonor(donor || null);
      return true;
    }
    return false;
  };

  const register = (userData: Partial<User>, donorData?: Partial<Donor>): User => {
    const newUser: User = {
      id: userData.id || `user-${Date.now()}`,
      name: userData.name || 'LifeLink User',
      email: userData.email || '',
      phone: userData.phone || '',
      role: (userData.role as UserRole) || 'recipient',
      verification_status: 'Pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (newUser.role === 'donor' && donorData) {
      const created = db.createDonor({
        user_id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone || '',
        blood_group: donorData.blood_group || 'O+',
        city: donorData.city || 'New Delhi',
        area: donorData.area || '',
        pin_code: donorData.pin_code || '',
        date_of_birth: donorData.date_of_birth || '1995-01-01',
        gender: donorData.gender || 'Prefer not to say',
        availability: 'Available',
        verification_status: 'Verified',
        total_donations: 0,
        visibility: 'Public',
        emergency_ready: true,
        latitude: donorData.latitude || 28.6139,
        longitude: donorData.longitude || 77.209,
      });
      setCurrentDonor(created);
    }
    setCurrentUser(newUser);
    return newUser;
  };

  const logout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(PENDING_ROLE_KEY);
    }
    setCurrentUser(null);
    setCurrentDonor(null);
    signOutFn?.();
  };

  const refreshUserData = () => {
    if (currentUser) {
      const donor = db.getDonorByUserId(currentUser.id);
      if (donor) setCurrentDonor(donor);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentDonor,
        isAuthenticated: Boolean(currentUser),
        isLoading,
        loginAsPersona,
        loginAsGuest,
        login,
        register,
        logout,
        refreshUserData,
      }}
    >
      {HAS_SUPABASE_ENV && (
        <SupabaseSync onSync={handleSync} onRegisterSignOut={handleRegisterSignOut} />
      )}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
