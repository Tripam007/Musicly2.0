"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSongRequestFulfilledEmail = sendSongRequestFulfilledEmail;
const nodemailer = __importStar(require("nodemailer"));
function escapeHtml(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
async function sendSongRequestFulfilledEmail(req) {
    // Only send emails to logged-in users (never anonymous/guest requests)
    if (req.isAnonymousUser === true || !req.userId) {
        return { status: 'skipped_anonymous' };
    }
    const toEmail = (req.userEmail || '').trim();
    if (!toEmail || !toEmail.includes('@')) {
        return { status: 'skipped_no_email' };
    }
    const songTitle = (req.title || 'Your requested song').trim();
    const artistName = (req.artist || 'Unknown Artist').trim();
    const listenerName = (req.userName || 'Musicly Listener').trim();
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
    const textBody = `Hi ${listenerName},\n\n${headline}\n\n${bodyLine}\n\nOpen Musicly to listen now.\n\n— Musicly`;
    const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 28px; background: #0f1117; color: #f8fafc; border-radius: 16px; border: 1px solid rgba(255,255,255,0.12);">
      <div style="font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #6ee7b7; margin-bottom: 10px;">
        ♪ Musicly Library Update
      </div>
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #ffffff;">${escapeHtml(headline)}</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
        Hi ${escapeHtml(listenerName)},
      </p>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #e2e8f0;">
        ${escapeHtml(bodyLine)}
      </p>
      <div style="padding: 14px 16px; border-radius: 12px; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(110, 231, 183, 0.3); margin-bottom: 20px;">
        <div style="font-size: 15px; font-weight: 700; color: #ffffff;">${escapeHtml(songTitle)}</div>
        <div style="font-size: 13px; color: #94a3b8; margin-top: 2px;">by ${escapeHtml(artistName)}</div>
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        Open Musicly anytime to listen to your track.
      </p>
    </div>
  `;
    // Option 1: Resend REST API (set RESEND_API_KEY in functions/.env or Cloud Function env)
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (resendApiKey) {
        try {
            const fromAddress = process.env.RESEND_FROM?.trim() || 'Musicly <onboarding@resend.dev>';
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${resendApiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: fromAddress,
                    to: [toEmail],
                    subject,
                    text: textBody,
                    html: htmlBody,
                }),
            });
            if (!res.ok) {
                const errText = await res.text();
                return { status: 'failed', provider: 'resend', error: `Resend HTTP ${res.status}: ${errText}` };
            }
            return { status: 'sent', provider: 'resend' };
        }
        catch (err) {
            return { status: 'failed', provider: 'resend', error: err?.message || String(err) };
        }
    }
    // Option 2: SMTP via Nodemailer (set SMTP_USER & SMTP_PASS, e.g. Gmail App Password)
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    if (smtpUser && smtpPass) {
        try {
            const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
            const smtpPort = Number(process.env.SMTP_PORT || 465);
            const transporter = nodemailer.createTransport({
                host: smtpHost,
                port: smtpPort,
                secure: smtpPort === 465,
                auth: {
                    user: smtpUser,
                    pass: smtpPass,
                },
            });
            const fromAddress = process.env.SMTP_FROM?.trim() || `Musicly <${smtpUser}>`;
            await transporter.sendMail({
                from: fromAddress,
                to: toEmail,
                subject,
                text: textBody,
                html: htmlBody,
            });
            return { status: 'sent', provider: 'smtp' };
        }
        catch (err) {
            return { status: 'failed', provider: 'smtp', error: err?.message || String(err) };
        }
    }
    return { status: 'skipped_no_config' };
}
//# sourceMappingURL=sendSongRequestEmail.js.map