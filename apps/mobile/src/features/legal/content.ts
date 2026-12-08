/**
 * DRAFT legal content — NOT reviewed by a lawyer.
 * Must be reviewed for compliance with the Data Privacy Act of 2012 (RA 10173)
 * and NPC issuances, the Internet Transactions Act of 2023 (RA 11967) and DTI
 * rules, and the Consumer Act (RA 7394) before production release.
 * See docs/known-issues.md.
 */
export interface LegalSection {
  heading: string;
  body: string;
}
export interface LegalDocument {
  title: string;
  updated: string;
  sections: LegalSection[];
}

export const LEGAL_DOCUMENTS = {
  terms: {
    title: 'Terms of Service',
    updated: 'Draft — December 2026',
    sections: [
      {
        heading: 'About Pickle Hub',
        body: 'Pickle Hub is a peer-to-peer marketplace where people in the Philippines buy and sell pickleball equipment, apparel and accessories. Pickle Hub is not a party to transactions between buyers and sellers, does not hold payments, and does not ship items.',
      },
      {
        heading: 'Your account',
        body: 'You must provide accurate information and keep your password secure. You are responsible for activity on your account. You may use one account to both buy and sell.',
      },
      {
        heading: 'Listings',
        body: 'Sellers must describe items honestly, including their true condition, and must have the right to sell them. Counterfeit, stolen, prohibited or unsafe items are not allowed. Listings may be removed if they break these terms or our Community Guidelines.',
      },
      {
        heading: 'Offers and transactions',
        body: 'An accepted offer reserves an item but does not mean payment or delivery has happened. Buyers and sellers arrange payment, meetup, pickup or courier delivery directly. A transaction is completed only when both parties confirm it in the app.',
      },
      {
        heading: 'Payments',
        body: 'Pickle Hub does not process payments and will never ask for your card details, bank credentials or PINs. Never share these with anyone in a chat.',
      },
      {
        heading: 'Moderation',
        body: 'We may review reported content, remove listings, and suspend accounts that violate these terms, to keep the community safe.',
      },
      {
        heading: 'Changes and contact',
        body: 'We may update these terms and will notify you of material changes. Contact details will be provided before public release.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Draft — December 2026',
    sections: [
      {
        heading: 'What we collect',
        body: 'Account data (email address and password hash), profile data you choose to share (username, display name, bio, photo, city or municipality), listings and photos you post, messages, offers, transactions, reviews, reports, and device push-notification tokens if you enable notifications.',
      },
      {
        heading: 'What we do not collect',
        body: 'We do not collect payment card numbers, bank credentials or PINs. We do not store or track your GPS position. If you allow location access, the app reads an approximate position on your device only to find your city or municipality (your phone’s operating system turns the position into a place name); only that city is used. You can always choose your city yourself instead, and you can turn location access off in your phone’s settings.',
      },
      {
        heading: 'How we use it',
        body: 'To run the marketplace: showing your listings, delivering messages and notifications, enabling offers and reviews, preventing fraud and abuse, and responding to reports.',
      },
      {
        heading: 'What others can see',
        body: 'Your public profile shows your username, display name, photo, bio, city or municipality, join date, active and sold listings, and reviews. Your email address is never shown to other users.',
      },
      {
        heading: 'Your rights',
        body: 'Under the Data Privacy Act of 2012 you may access, correct and request deletion of your personal data. You can edit your profile at any time and delete your account from Settings.',
      },
      {
        heading: 'Retention and security',
        body: 'Data is stored with our hosting provider and protected with access controls. When you delete your account, your personal profile data is removed; messages you sent may remain visible to the recipient as from a "Deleted user".',
      },
      { heading: 'Contact', body: 'A Data Protection Officer contact will be published before public release.' },
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    updated: 'Draft — December 2026',
    sections: [
      {
        heading: 'Be honest',
        body: 'Use your own photos, describe the real condition of your gear, and disclose defects. Do not misrepresent counterfeit items as authentic.',
      },
      {
        heading: 'Pickleball only',
        body: 'List pickleball equipment, apparel and accessories. Weapons, drugs, alcohol, tobacco, adult content, live animals, recalled products and counterfeit goods are prohibited.',
      },
      {
        heading: 'Be respectful',
        body: 'No harassment, hate speech, threats or spam. Respect a “no” and do not pressure other members.',
      },
      {
        heading: 'Meet safely',
        body: 'Meet in busy public places such as malls or clubhouses, bring a friend if you can, inspect items before paying, and never pay in advance to someone you do not trust.',
      },
      {
        heading: 'Report problems',
        body: 'Use Report on any listing, profile, conversation or review that breaks these rules. You can also block anyone you no longer want to hear from.',
      },
    ],
  },
} satisfies Record<string, LegalDocument>;

export type LegalDocumentKey = keyof typeof LEGAL_DOCUMENTS;
