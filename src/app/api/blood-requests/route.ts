import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { BloodGroup, RequestStatus } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { verifyCaptcha } from '@/lib/captcha';
import { ALL_BLOOD_GROUPS } from '@/lib/compatibility';
import { dispatchEmergencySosAlerts } from '@/lib/notifications';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bloodGroup = searchParams.get('bloodGroup') as BloodGroup | undefined;
    const urgency = searchParams.get('urgency') || undefined;
    const status = searchParams.get('status') as RequestStatus | undefined;
    const city = searchParams.get('city') || undefined;

    try {
      const supabase = await createClient();
      let query = supabase
        .from('blood_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (bloodGroup) query = query.eq('blood_group', bloodGroup);
      if (urgency) query = query.eq('urgency', urgency);
      if (status) query = query.eq('status', status);
      if (city) query = query.ilike('city', `%${city}%`);

      const { data: dbRequests, error } = await query;

      if (!error && dbRequests && dbRequests.length > 0) {
        return NextResponse.json({
          success: true,
          count: dbRequests.length,
          data: dbRequests,
          source: 'supabase_database',
        });
      }
    } catch (dbErr) {
      console.warn('Supabase blood_requests query skipped, using memory store:', dbErr);
    }

    const requests = db.getBloodRequests({
      bloodGroup,
      urgency,
      status,
      city,
    });

    return NextResponse.json({
      success: true,
      count: requests.length,
      data: requests,
      source: 'memory_store',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const body = await request.json();

    const {
      patient_name,
      blood_group,
      hospital,
      city,
      quantity_units,
      urgency,
      requester_name,
      requester_phone,
      contact_number,
      is_emergency_sos,
      captchaToken,
      captchaAnswer,
      otp_verified,
      prescription_file_name,
      prescription_file_url,
      area,
      pin_code,
      notes,
      required_by,
    } = body;

    if (!patient_name || typeof patient_name !== 'string' || patient_name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Valid patient name is required.' },
        { status: 400 }
      );
    }

    if (!blood_group || !ALL_BLOOD_GROUPS.includes(blood_group)) {
      return NextResponse.json(
        { success: false, error: 'Valid blood group is required.' },
        { status: 400 }
      );
    }

    if (!hospital || typeof hospital !== 'string' || hospital.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Valid hospital name is required.' },
        { status: 400 }
      );
    }

    if (!city || typeof city !== 'string' || city.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Valid city name is required.' },
        { status: 400 }
      );
    }

    const units = Number(quantity_units);
    if (!Number.isInteger(units) || units < 1 || units > 50) {
      return NextResponse.json(
        { success: false, error: 'Units must be an integer between 1 and 50.' },
        { status: 400 }
      );
    }

    const phone = (requester_phone || contact_number || '').replace(/\s+/g, '').trim();
    if (!/^\+\d{10,15}$/.test(phone)) {
      return NextResponse.json(
        { success: false, error: 'Valid requester phone number with country code is required.' },
        { status: 400 }
      );
    }

    if (!prescription_file_name && !prescription_file_url) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Hospital Requisition or Doctor Prescription document is required. Please upload it before submitting.',
        },
        { status: 400 }
      );
    }

    const { isAuthenticated, userId } = await auth();
    const clerkUser = isAuthenticated ? await currentUser() : null;

    if (is_emergency_sos) {
      const rateCheck = checkRateLimit(`sos_${ip}`, 3, 10 * 60 * 1000);
      if (!rateCheck.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many SOS broadcasts. Please wait ${rateCheck.resetSeconds} seconds before trying again.`,
          },
          { status: 429 }
        );
      }

      if (captchaToken || captchaAnswer) {
        const captchaRes = verifyCaptcha(captchaToken, captchaAnswer);
        if (!captchaRes.valid) {
          return NextResponse.json(
            { success: false, error: captchaRes.error || 'CAPTCHA verification failed.' },
            { status: 400 }
          );
        }
      }

      if (!otp_verified) {
        return NextResponse.json(
          {
            success: false,
            error: 'Phone number verification via OTP is required for Emergency SOS requests.',
          },
          { status: 400 }
        );
      }
    } else if (!isAuthenticated || !userId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required. Please sign in to create routine blood requests.',
        },
        { status: 401 }
      );
    }

    let persistedReq: any = null;
    const supabase = await createClient();
    const { data: inserted, error: insertError } = await supabase
      .from('blood_requests')
      .insert({
        clerk_user_id: userId ?? null,
        requester_name:
          requester_name ||
          clerkUser?.fullName ||
          clerkUser?.primaryEmailAddress?.emailAddress ||
          patient_name.trim(),
        requester_phone: phone,
        patient_name: patient_name.trim(),
        blood_group,
        hospital: hospital.trim(),
        city: city.trim(),
        area: area || '',
        pin_code: pin_code || '',
        quantity_units: units,
        urgency: urgency || (is_emergency_sos ? 'Critical' : 'Normal'),
        status: 'Open',
        is_emergency_sos: Boolean(is_emergency_sos),
        contact_number: phone,
        notes: notes || null,
        prescription_file_name: prescription_file_name || null,
        prescription_file_url: prescription_file_url || null,
        required_by: required_by || new Date(Date.now() + 86400000).toISOString(),
      })
      .select('*')
      .single();

    if (!insertError && inserted) {
      persistedReq = inserted;
    } else {
      persistedReq = db.createBloodRequest({
        ...body,
        quantity_units: units,
        requester_phone: phone,
        contact_number: phone,
        urgency: urgency || (is_emergency_sos ? 'Critical' : 'Normal'),
      });
    }

    if (persistedReq.is_emergency_sos || persistedReq.urgency === 'Critical') {
      try {
        await dispatchEmergencySosAlerts({
          requestId: persistedReq.id,
          patientName: persistedReq.patient_name,
          bloodGroup: persistedReq.blood_group,
          hospital: persistedReq.hospital,
          city: persistedReq.city,
          units: Number(persistedReq.quantity_units),
          contactNumber: persistedReq.contact_number,
        });
      } catch (dispatchErr) {
        console.warn('SOS SMS/WhatsApp dispatch warning:', dispatchErr);
      }
    }

    return NextResponse.json({ success: true, data: persistedReq }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
