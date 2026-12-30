import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { BloodGroup, DonorAvailability } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';
import { getSession, SESSION_COOKIE } from '@/lib/session';
import { ALL_BLOOD_GROUPS } from '@/lib/compatibility';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bloodGroup = searchParams.get('bloodGroup') as BloodGroup | undefined;
    const includeCompatible = searchParams.get('includeCompatible') === 'true';
    const city = searchParams.get('city') || undefined;
    const availability = (searchParams.get('availability') as DonorAvailability) || undefined;
    const verifiedOnly = searchParams.get('verifiedOnly') === 'true';
    const searchQuery = searchParams.get('q') || undefined;

    let isAuthenticated = false;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) isAuthenticated = true;
    } catch {
      const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
      const session = sessionCookie ? getSession(sessionCookie) : null;
      isAuthenticated = Boolean(session && session.userId);
    }

    const sanitizeDonor = (d: any) => {
      if (isAuthenticated) return { ...d, isContactMasked: false };
      const rawPhone = d.phone || '';
      const cleanPhone = String(rawPhone).trim();
      const maskedPhone =
        cleanPhone.length > 4 ? `+91 ••••• ••${cleanPhone.slice(-4)}` : '+91 ••••• •••••';
      let maskedEmail = '';
      if (d.email && String(d.email).includes('@')) {
        const [u, dom] = String(d.email).split('@');
        maskedEmail = `${u.slice(0, 2)}•••@${dom}`;
      }
      return {
        ...d,
        phone: maskedPhone,
        email: maskedEmail,
        isContactMasked: true,
        latitude: d.latitude ? Math.round(Number(d.latitude) * 100) / 100 : null,
        longitude: d.longitude ? Math.round(Number(d.longitude) * 100) / 100 : null,
      };
    };

    try {
      const supabase = await createClient();
      let query = supabase
        .from('donors')
        .select('*')
        .neq('visibility', 'Private')
        .order('rating', { ascending: false });

      if (bloodGroup && bloodGroup !== ('All' as any)) {
        query = query.eq('blood_group', bloodGroup);
      }
      if (city) {
        query = query.ilike('city', `%${city}%`);
      }
      if (availability) {
        query = query.eq('availability', availability);
      }
      if (verifiedOnly) {
        query = query.eq('verification_status', 'Verified');
      }

      const { data: dbDonors, error } = await query;

      if (!error && dbDonors && dbDonors.length > 0) {
        return NextResponse.json({
          success: true,
          count: dbDonors.length,
          data: dbDonors.map(sanitizeDonor),
          source: 'supabase_database',
        });
      }
    } catch (dbErr) {
      console.warn('Supabase donor query skipped, using memory store:', dbErr);
    }

    const donors = db.getDonors({
      bloodGroup: bloodGroup && bloodGroup !== ('All' as any) ? bloodGroup : undefined,
      includeCompatible,
      city,
      availability,
      verifiedOnly,
      searchQuery,
    });

    return NextResponse.json({
      success: true,
      count: donors.length,
      data: donors.map(sanitizeDonor),
      source: 'memory_store',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in.' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile && profile.role !== 'donor' && profile.role !== 'admin') {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized. Only donor or admin accounts can perform this action.',
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (!body.name || typeof body.name !== 'string') {
      return NextResponse.json({ success: false, error: 'Donor name is required.' }, { status: 400 });
    }

    if (!body.blood_group || !ALL_BLOOD_GROUPS.includes(body.blood_group)) {
      return NextResponse.json(
        { success: false, error: 'Valid blood group is required.' },
        { status: 400 }
      );
    }

    if (!body.city || typeof body.city !== 'string') {
      return NextResponse.json({ success: false, error: 'City is required.' }, { status: 400 });
    }

    const { data: inserted, error: insertError } = await supabase
      .from('donors')
      .insert({
        user_id: user.id,
        name: body.name,
        email: body.email || user.email || '',
        phone: body.phone || '',
        blood_group: body.blood_group,
        date_of_birth: body.date_of_birth || null,
        gender: body.gender || 'Prefer not to say',
        city: body.city,
        area: body.area || '',
        pin_code: body.pin_code || '',
        latitude: body.latitude || null,
        longitude: body.longitude || null,
        availability: body.availability || 'Available',
        verification_status: body.verification_status || 'Unverified',
        visibility: body.visibility || 'Public',
        emergency_ready: body.emergency_ready ?? true,
        bio: body.bio || null,
      })
      .select('*')
      .single();

    if (insertError) {
      return NextResponse.json({ success: false, error: insertError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: inserted }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
