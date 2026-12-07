import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

interface ConsultationPayload {
  name?: unknown;
  email?: unknown;
  service?: unknown;
  destination?: unknown;
  preferredDate?: unknown;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function isValidString(value: unknown, maxLength = 200): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

export async function POST(request: Request) {
  let body: ConsultationPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { name, email, service, destination, preferredDate } = body;

  if (
    !isValidString(name, 120) ||
    !isValidString(email, 254) ||
    !isValidString(service, 100) ||
    !isValidString(destination, 100) ||
    !isValidString(preferredDate, 40)
  ) {
    return NextResponse.json(
      { error: 'Please fill in all required fields.' },
      { status: 400 }
    );
  }

  const cleanName = stripNewlines(name);
  const cleanEmail = stripNewlines(email);
  const cleanService = stripNewlines(service);
  const cleanDestination = stripNewlines(destination);
  const cleanDate = stripNewlines(preferredDate);

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return NextResponse.json(
      { error: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }

  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || gmailUser;

  if (!gmailUser || !gmailAppPassword || !adminEmail) {
    console.error('Missing GMAIL_USER or GMAIL_APP_PASSWORD environment variables.');
    return NextResponse.json(
      { error: 'Email service is not configured on the server.' },
      { status: 500 }
    );
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    await transporter.sendMail({
      from: `"Atlas Crown Immigration" <${gmailUser}>`,
      to: adminEmail,
      replyTo: cleanEmail,
      subject: `New Consultation Request: ${cleanService} (${cleanDestination}) - ${cleanName}`,
      text: [
        'New Consultation Booking Received',
        '-----------------------------------',
        `Full Name: ${cleanName}`,
        `Email Address: ${cleanEmail}`,
        `Visa Service: ${cleanService}`,
        `Preferred Country: ${cleanDestination}`,
        `Preferred Date: ${cleanDate}`,
        `Submitted At: ${new Date().toISOString()}`,
      ].join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <div style="background: linear-gradient(90deg, #172554, #0f172a); color: #ffffff; padding: 20px 24px;">
            <p style="margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #fcd34d; font-weight: bold;">Atlas Crown Immigration</p>
            <h2 style="margin: 6px 0 0; font-size: 20px;">New Consultation Request</h2>
          </div>
          <div style="padding: 24px; background-color: #ffffff; color: #1e293b;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: bold; width: 160px; color: #475569;">Full Name</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9;">${escapeHtml(cleanName)}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: bold; color: #475569;">Email Address</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9;"><a href="mailto:${escapeHtml(cleanEmail)}" style="color: #1d4ed8;">${escapeHtml(cleanEmail)}</a></td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: bold; color: #475569;">Visa Service</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9;">${escapeHtml(cleanService)}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-weight: bold; color: #475569;">Preferred Country</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9;">${escapeHtml(cleanDestination)}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; font-weight: bold; color: #475569;">Preferred Date</td>
                <td style="padding: 10px 0;">${escapeHtml(cleanDate)}</td>
              </tr>
            </table>
          </div>
          <div style="background-color: #f8fafc; padding: 14px 24px; font-size: 12px; color: #64748b;">
            Reply directly to this email to respond to ${escapeHtml(cleanName)}.
          </div>
        </div>
      `,
    });

    return NextResponse.json(
      { success: true, message: 'Consultation request sent successfully.' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Failed to send consultation email:', error);
    return NextResponse.json(
      { error: 'Unable to send your request right now. Please try again later.' },
      { status: 500 }
    );
  }
}
