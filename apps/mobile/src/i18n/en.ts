import type { Dict } from './vi'

const en: Dict = {
  common: {
    appName: 'Gọn', login: 'Log in', register: 'Sign up', logout: 'Log out', cancel: 'Cancel', save: 'Save changes',
    close: 'Close', copy: 'Copy', copied: 'Copied!', share: 'Share', delete: 'Delete', edit: 'Edit', retry: 'Retry',
    loading: 'Loading…', or: 'or', email: 'Email', password: 'Password', fullName: 'Full name', continue: 'Continue',
    somethingWrong: 'Something went wrong. Please try again.', networkError: 'Cannot reach the server. Check your connection and try again.',
    upgradePro: 'Upgrade to Pro', proBadge: 'PRO', language: 'Language', seeAll: 'See all', done: 'Done',
  },
  tabs: { home: 'Home', links: 'Links', stats: 'Stats', account: 'Account', create: 'New link' },
  landing: {
    badge: 'New · Real-time analytics',
    title1: 'Shorten links.', title2: 'Measure every click.',
    subtitle: 'Short, memorable links with QR codes and analytics by source, device and location.',
    getStarted: 'Get started free', haveAccount: 'I already have an account',
    f1: 'Memorable custom aliases', f2: 'Branded QR codes', f3: 'Know who came from Zalo, Facebook, TikTok',
  },
  auth: {
    twoFactorTitle: 'Two-step sign-in', twoFactorSubtitle: 'Enter the 6-digit code from your authenticator app.', twoFactorRecoverySubtitle: 'Enter one of your saved recovery codes.', authCode: 'Authentication code', recoveryCode: 'Recovery code', verify: 'Verify', useRecovery: 'Use a recovery code', useAuthApp: 'Use the authenticator app',
    welcomeBack: 'Welcome back!', loginSubtitle: 'Log in to manage your links and analytics.',
    createAccount: 'Create your Gọn account', registerSubtitle: 'Free forever for 50 links a month.',
    withGoogle: 'Continue with Google', orEmail: 'or use email', forgot: 'Forgot password?',
    noAccount: 'No account yet?', hasAccount: 'Already have an account?', passwordHint: 'At least 8 characters with letters and digits.',
    agree: "By signing up you agree to Gọn's Terms and Privacy Policy.",
    forgotTitle: 'Forgot password', forgotSubtitle: "Enter your email and we'll send you a reset link.",
    sendLink: 'Send link', forgotSent: 'If the email exists you will receive a reset link within minutes. Check your Spam folder too.',
    verifyBanner: 'Please verify your email to secure your account.', resend: 'Resend', resent: 'Verification email sent.',
    captcha: 'Verify you are human',
  },
  validation: {
    required: 'This field is required.', email: 'Invalid email.', passwordMin: 'Password needs at least 8 characters.',
    passwordLetterDigit: 'Password needs letters and digits.', url: 'Invalid URL.',
    alias: 'Alias may contain lowercase letters, digits and hyphens.', aliasLength: 'Alias must be 3–50 characters.',
    max: 'At most {{max}} characters.', passwordsMismatch: 'Passwords do not match.',
  },
  home: {
    greeting: 'Hi, {{name}} 👋', subtitle: "Here's how your links are doing today",
    totalClicks: 'Total clicks', clicksToday: '+{{count}} today', totalLinks: 'Links created', activeLinks: '{{count}} active',
    quota: '{{used}}/{{limit}} links used this month', recent: 'Recent links', search: 'Search links…',
    emptyTitle: 'No links yet', emptyDesc: 'Tap + to shorten your first link.',
  },
  links: {
    title: 'My links', all: 'All', active: 'Active', expiring: 'Expiring', expired: 'Expired', disabled: 'Blocked',
    sortNewest: 'Newest', sortClicks: 'Most clicks', clicks: '{{count}} clicks', noResults: 'No matching links.',
    created: 'Created {{date}}', expires: 'Expires {{date}}', protected: 'Password protected',
  },
  create: {
    title: 'New link', editTitle: 'Edit link', url: 'Destination URL', urlPlaceholder: 'https://…', paste: 'Paste',
    linkTitle: 'Title (optional)', titlePlaceholder: 'e.g. Tet sale', alias: 'Custom alias', aliasPlaceholder: 'tet-sale',
    aliasAvailable: 'Alias is available', aliasTaken: 'Alias is taken', expiry: 'Expiry', expiryDays: 'Expires in',
    days: '{{count}} days', password: 'Password protect', passwordPlaceholder: 'Password to open the link', proOnly: 'Pro plan only',
    submit: 'Shorten', saving: 'Saving…', successTitle: 'Your link is ready 🎉', successDesc: 'Copy or share it right away.',
    viewStats: 'View stats', createAnother: 'Create another', removeExpiry: 'Remove expiry', removePassword: 'Remove password',
    keepPassword: 'Has a password — leave empty to keep it', limitReached: 'You have used all {{limit}} free links this month.',
  },
  stats: {
    title: 'Analytics', overview: 'Overview', clicks: 'Clicks', visitors: 'Visitors', today: 'Today', total: 'Total',
    daily: 'Clicks per day', sources: 'Traffic sources', devices: 'Devices', countries: 'Countries', cities: 'Cities',
    browsers: 'Browsers', os: 'Operating systems', topLinks: 'Top links', noData: 'No data in this range yet.',
    unknown: 'Unknown', Direct: 'Direct', desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet', bot: 'Bot',
    range: '{{count}} days', year: '1 year', proRange: 'Ranges over 30 days require Pro.',
  },
  link: {
    copyLink: 'Copy link', qr: 'QR code', open: 'Open destination', deleteTitle: 'Delete this link?',
    deleteDesc: '{{url}} will stop working immediately and cannot be restored.', deleted: 'Link deleted.', saved: 'Changes saved.',
    qrTitle: 'QR code', qrShare: 'Share QR image', qrColor: 'Color', qrHint: 'Scan to open {{url}}',
  },
  account: {
    title: 'Account', profile: 'Profile', displayName: 'Display name', plan: 'Current plan', free: 'Free', pro: 'Pro',
    proUntil: 'Pro until {{date}}', upgradeDesc: 'Unlimited links, passwords & expiry, 1-year analytics.',
    security: 'Security', changePassword: 'Change password', setPassword: 'Set password', currentPassword: 'Current password',
    newPassword: 'New password', confirmPassword: 'Confirm new password', passwordChanged: 'Password changed.', logoutAll: 'Log out of all devices',
    legal: 'Legal', terms: 'Terms of Service', privacy: 'Privacy Policy', report: 'Report a bad link',
    deleteAccount: 'Delete account', deleteAccountDesc: 'All links and analytics will be permanently deleted. This cannot be undone.',
    deleteConfirm: 'Delete forever', version: 'Version {{version}}', vietnamese: 'Tiếng Việt', english: 'English',
  },
  billing: {
    title: 'Upgrade to Pro', subtitle: 'Secure payment via PayOS (VietQR, local banks).',
    months: '{{count}} months', perMonth: '{{price}}/month', save: 'Save {{pct}}%', pay: 'Pay {{price}}',
    f1: 'Unlimited links', f2: 'Link passwords & expiry', f3: '1-year analytics + CSV export', f4: 'Branded QR codes',
    disabled: 'Payments are not enabled on the server.', checking: 'Checking payment…', success: 'Welcome to Gọn Pro! 🎉',
    history: 'Payment history', paid: 'Paid', pending: 'Pending', cancelled: 'Cancelled',
  },
}

export default en
