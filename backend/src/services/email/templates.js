/**
 * Email templates for user invitations, course events, and notifications.
 * Each template returns { subject, text } which the email service converts to HTML.
 */

export function inviteTemplate({
  name, company, appName = 'Sales Coach', appUrl = 'https://app.salescoach.ai', temporaryPassword,
}) {
  return {
    subject: `Join ${appName} at ${company}`,
    text: `Hi ${name},

You're invited to join ${company} on ${appName}.

Sign in at: ${appUrl}
Use this temporary password: ${temporaryPassword}

You'll be asked to choose your own password when you first sign in.

If you have any questions, contact your company administrator.

—
${appName}`,
  };
}

export function resendInviteTemplate({
  name, company, appName = 'Sales Coach', appUrl = 'https://app.salescoach.ai', temporaryPassword,
}) {
  return {
    subject: `Your ${appName} invitation (resent)`,
    text: `Hi ${name},

We're resending your invitation to join ${company} on ${appName}.

Sign in at: ${appUrl}
Use this temporary password: ${temporaryPassword}

You'll be asked to choose your own password when you first sign in.

If you have any questions, contact your company administrator.

—
${appName}`,
  };
}

/** Stub for F-13: plan is ready for review. */
export function planReadyTemplate({
  productName, company, appName = 'Sales Coach', appUrl = 'https://app.salescoach.ai',
}) {
  return {
    subject: `${productName} at ${company}: course plan is ready for review`,
    text: `Hi,

The course plan for ${productName} at ${company} is ready for review on ${appName}.

Review it at: ${appUrl}

—
${appName}`,
  };
}

/** Stub for F-13: review is ready for approval. */
export function reviewReadyTemplate({
  productName, company, appName = 'Sales Coach', appUrl = 'https://app.salescoach.ai',
}) {
  return {
    subject: `${productName} at ${company}: ready to approve`,
    text: `Hi,

${productName} at ${company} is ready for final approval on ${appName}.

Approve it at: ${appUrl}

—
${appName}`,
  };
}

/** Stub for F-15: course is now live. */
export function goLiveTemplate({
  productName, company, appName = 'Sales Coach', appUrl = 'https://app.salescoach.ai',
}) {
  return {
    subject: `${productName} is now live at ${company}`,
    text: `Hi,

${productName} is now live at ${company} on ${appName}.

Learners can start the course at: ${appUrl}

—
${appName}`,
  };
}

/** G-08: the code for "Forgot password?". The code is not in the subject: subjects show on locked phones. */
export function passwordResetTemplate({ name, code, minutes, appName = 'Sales Coach' }) {
  return {
    subject: `Reset your ${appName} password`,
    text: `Hi ${name},

Your code to set a new password is ${code}. It works for ${minutes} minutes.

If you did not ask for this, you can ignore this email. Your password stays the same. Never give this code to anyone.

—
${appName}`,
  };
}
