import React from 'react';
import { X } from 'lucide-react';
import { useStore, type LegalDocKey } from '../context/StoreContext';

const LEGAL_CONTENT: Record<
  LegalDocKey,
  { title: string; sections: { heading: string; body: string }[] }
> = {
  about: {
    title: 'About CRE CARD',
    sections: [
      {
        heading: 'Our Collectible Studio',
        body: 'CRE CARD is a digital card showcase and scheduled pack draw platform celebrating pastel illustrations, tactile foil pack animations, and transparent studio ledger tracking.',
      },
      {
        heading: 'Non-Monetary Showcase Guarantee',
        body: 'CRE CARD is built strictly for visual enjoyment and studio-managed pack draws. Draw chances are granted directly by Studio Admins with no monetary checkout or cash payouts.',
      },
    ],
  },
  support: {
    title: 'Customer Support',
    sections: [
      {
        heading: 'Need Help with Your Account or Draw Chances?',
        body: 'Reach out to our studio team at support@crecard.studio for help with account verification, draw chances granted by admin, or pack schedules.',
      },
      {
        heading: 'Studio Hours',
        body: 'Monday to Friday, 9:00 AM – 6:00 PM (GMT+8). Responses are sent within one business day.',
      },
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    sections: [
      {
        heading: 'How do pack draws work?',
        body: 'Studio Admins assign draw chances to your account and configure pack end times. Pick any open pack on the Packs page and click Draw Pack to experience the 7-stage 3D reveal.',
      },
      {
        heading: 'How are prize artworks added?',
        body: 'Studio Admins upload pack covers and prize illustrations directly in the Admin Dashboard without extra naming steps—revealing pure artwork on each draw.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'Account & Activity Privacy',
        body: 'Your account email, draw chances, and draw history are managed securely. Public feed summaries omit personal contact details.',
      },
      {
        heading: 'Local & Cloud Sync',
        body: 'Studio previews sync cleanly with Firebase Authentication and Cloud Firestore when signed in.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    sections: [
      {
        heading: 'Platform Usage',
        body: 'CRE CARD provides digital pack draws and visual artwork previews for personal enjoyment. Studio Admins reserve the right to manage draw chances and suspend accounts violating studio rules.',
      },
      {
        heading: 'Artwork Rights',
        body: 'All original CRE CARD pack wrappers, crest designs, and uploaded prize illustrations are curated for this platform showcase.',
      },
    ],
  },
};

export function LegalModal() {
  const { legalModal, setLegalModal } = useStore();
  if (!legalModal) return null;

  const doc = LEGAL_CONTENT[legalModal];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      className="fixed inset-0 z-50 bg-[#141418]/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#FFFCF7] rounded-3xl cre-outline cre-shadow-lg max-w-xl w-full overflow-hidden">
        <div className="px-6 py-4 bg-[#E3F4FF] border-b-[2.5px] border-[#141418] flex items-center justify-between">
          <h2 className="text-2xl text-[#141418]">{doc.title}</h2>
          <button
            type="button"
            onClick={() => setLegalModal(null)}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {doc.sections.map((sec) => (
            <div key={sec.heading} className="space-y-1.5">
              <h3 className="text-lg text-[#141418]">{sec.heading}</h3>
              <p className="text-sm text-[#141418]/80 leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
