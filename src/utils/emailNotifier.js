import { firestore } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const LOCAL_CONFIG_KEY = 'musicly_admin_email_config';
const DEFAULT_GMAIL_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbxEZwPzuq-a7FzwPrXBKIXP9GeNMXjQx0eWFdOrN7ByjDmf1rYDIrKFg0sUU0zmBvGk/exec';

export const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  if (data.to) {
    MailApp.sendEmail({
      to: data.to,
      subject: data.subject,
      body: data.message,
      htmlBody: data.html || undefined
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export async function loadAdminEmailConfig(adminUid) {
  let local = {};
  try {
    const raw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (raw) local = JSON.parse(raw) || {};
  } catch {}

  if (!firestore || !adminUid) return local;

  try {
    const ref = doc(firestore, 'users', adminUid, 'private_settings', 'email_config');
    const snap = await Promise.race([
      getDoc(ref),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500))
    ]);
    if (snap && snap.exists()) {
      const merged = { ...local, ...snap.data() };
      try {
        localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(merged));
      } catch {}
      return merged;
    }
  } catch {}

  return local;
}

export async function saveAdminEmailConfig(adminUid, config) {
  const clean = {
    gmailWebhookUrl: (config?.gmailWebhookUrl || '').trim(),
    emailjsServiceId: (config?.emailjsServiceId || '').trim(),
    emailjsTemplateId: (config?.emailjsTemplateId || '').trim(),
    emailjsPublicKey: (config?.emailjsPublicKey || '').trim(),
    updatedAt: Date.now()
  };

  try {
    localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(clean));
  } catch {}

  if (firestore && adminUid) {
    try {
      const ref = doc(firestore, 'users', adminUid, 'private_settings', 'email_config');
      await Promise.race([
        setDoc(ref, clean, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500))
      ]);
    } catch (err) {
      console.warn('Could not sync email config to Firestore:', err?.message);
    }
  }

  return clean;
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendSongRequestNotificationEmail(req, adminUid) {
  // Strictly only send emails to logged-in users, never anonymous/guest users
  if (!req || req.isAnonymousUser === true || !req.userId) {
    return { status: 'skipped_anonymous' };
  }

  const toEmail = (req.userEmail || '').trim();
  if (!toEmail || !toEmail.includes('@')) {
    return { status: 'skipped_no_email' };
  }

  const config = await loadAdminEmailConfig(adminUid);
  const webhookUrl = (config?.gmailWebhookUrl || import.meta.env.VITE_GMAIL_WEBHOOK_URL || DEFAULT_GMAIL_WEBHOOK_URL || '').trim();
  const emailjsServiceId = (config?.emailjsServiceId || import.meta.env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const emailjsTemplateId = (config?.emailjsTemplateId || import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const emailjsPublicKey = (config?.emailjsPublicKey || import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '').trim();

  const songTitle = (req.title || 'Your requested song').trim();
  const artistName = (req.artist || 'Unknown Artist').trim();
  const listenerName = (req.userName || 'Musicly Listener').trim();
  const adminNote = (req.adminNote || '').trim();
  const isAlreadyUploaded = req.fulfillmentType === 'already_uploaded';

  const subject = isAlreadyUploaded
    ? `♪ "${songTitle}" is already on Musicly!`
    : `♪ Your requested song "${songTitle}" is now live on Musicly!`;

  const headline = isAlreadyUploaded
    ? 'Good news — your requested song is already available!'
    : 'Your requested song has been uploaded!';

  const bodyLine = isAlreadyUploaded
    ? `The track "${songTitle}" by ${artistName} is already uploaded in the Musicly Public Library and ready for you to stream.`
    : `The track "${songTitle}" by ${artistName} that you requested has just been uploaded to the Musicly Public Library and is ready to play.`;

  const adminNoteText = adminNote ? `\n\nNote from Admin: ${adminNote}` : '';
  const message = `Hi ${listenerName},\n\n${headline}\n\n${bodyLine}${adminNoteText}\n\nOpen Musicly to listen now.\n\n— Musicly`;

  const adminNoteHtml = adminNote
    ? `
      <div style="padding: 12px 14px; border-radius: 10px; background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.28); margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #fbbf24; margin-bottom: 4px;">Note from Admin</div>
        <div style="font-size: 13px; line-height: 1.5; color: #fef3c7;">${escapeHtml(adminNote)}</div>
      </div>`
    : '';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 28px; background: #0f1117; color: #f8fafc; border-radius: 16px; border: 1px solid rgba(255,255,255,0.12);">
      <div style="font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #6ee7b7; margin-bottom: 10px;">
        ♪ Musicly Library Update
      </div>
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #ffffff;">${escapeHtml(headline)}</h2>
      <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">Hi ${escapeHtml(listenerName)},</p>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #e2e8f0;">${escapeHtml(bodyLine)}</p>
      <div style="padding: 14px 16px; border-radius: 12px; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(110, 231, 183, 0.3); margin-bottom: 20px;">
        <div style="font-size: 15px; font-weight: 700; color: #ffffff;">${escapeHtml(songTitle)}</div>
        <div style="font-size: 13px; color: #94a3b8; margin-top: 2px;">by ${escapeHtml(artistName)}</div>
      </div>${adminNoteHtml}
      <p style="margin: 0; font-size: 12px; color: #64748b;">Open Musicly anytime to listen to your track.</p>
    </div>
  `;

  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          to: toEmail,
          userName: listenerName,
          title: songTitle,
          artist: artistName,
          fulfillmentType: req.fulfillmentType || 'uploaded',
          adminNote,
          subject,
          message,
          html
        })
      });
      return { status: 'sent', provider: 'gmail_webhook', to: toEmail };
    } catch (err) {
      return { status: 'failed', provider: 'gmail_webhook', error: err?.message || 'Webhook failed' };
    }
  }

  if (emailjsServiceId && emailjsTemplateId && emailjsPublicKey) {
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: emailjsServiceId,
          template_id: emailjsTemplateId,
          user_id: emailjsPublicKey,
          template_params: {
            to_email: toEmail,
            to_name: listenerName,
            song_title: songTitle,
            song_artist: artistName,
            subject,
            message
          }
        })
      });
      if (!res.ok) {
        const errText = await res.text();
        return { status: 'failed', provider: 'emailjs', error: errText || `HTTP ${res.status}` };
      }
      return { status: 'sent', provider: 'emailjs', to: toEmail };
    } catch (err) {
      return { status: 'failed', provider: 'emailjs', error: err?.message || 'EmailJS failed' };
    }
  }

  return { status: 'not_configured', to: toEmail };
}
