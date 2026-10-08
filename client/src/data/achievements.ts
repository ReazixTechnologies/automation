/**
 * Achievements shown in the login slideshow.
 *
 * Every field below is transcribed from the institute's own published posters
 * in `public/assets/achievements/`. Nothing here is invented: if a detail is
 * not printed on the poster, it is not listed. To add a slide, add the poster
 * image and copy its text — do not fill gaps from memory.
 */

export interface Achievement {
  id: string;
  image: string;
  /** Category strip above the figure, e.g. "Placement Achievement". */
  category: string;
  /** The headline figure exactly as printed: "9 LPA", "₹65,000 Cash Prize + Trophy". */
  headline: string;
  /** The recruiter or event the figure belongs to. */
  organisation: string;
  /** Batch or year line printed on the poster. */
  period: string;
  /** Full description used as the image's alt text. */
  alt: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'tcs-9lpa',
    image: '/assets/achievements/placement-tcs-9lpa.png',
    category: 'Placement Achievement',
    headline: '9 LPA',
    organisation: 'Tata Consultancy Services',
    period: 'Batch 2024–25',
    alt: 'RCPIT congratulations poster for a Batch 2024–25 student placed at Tata Consultancy Services with a 9 LPA offer.',
  },
  {
    id: 'amazon-7lpa',
    image: '/assets/achievements/placement-amazon-7lpa.png',
    category: 'Placement Achievement',
    headline: '7 LPA',
    organisation: 'Amazon',
    period: 'Batch 2025–26',
    alt: 'RCPIT congratulations poster for a Batch 2025–26 Computer Engineering student placed at Amazon with a 7 LPA offer.',
  },
  {
    id: 'recruitcrm-7lpa',
    image: '/assets/achievements/placement-recruitcrm-7lpa.png',
    category: 'Campus Placement',
    headline: '07 LPA',
    organisation: 'Recruit CRM · Technical Support Engineer',
    period: 'Campus Placement 2023–24',
    alt: 'RCPIT campus placement 2023–24 poster for a student placed at Recruit CRM as a Technical Support Engineer with a 07 LPA package.',
  },
  {
    id: 'webmd-6-7lpa',
    image: '/assets/achievements/placement-webmd-6-7lpa.png',
    category: 'Placement Achievement',
    headline: '6.7 LPA',
    organisation: 'WebMD',
    period: 'Batch 2024–25',
    alt: 'RCPIT congratulations poster for a Batch 2024–25 student placed at WebMD with a 6.7 LPA offer.',
  },
  {
    id: 'amazon-6lpa',
    image: '/assets/achievements/placement-amazon-6lpa.png',
    category: 'Placement Achievement',
    headline: '6 LPA',
    organisation: 'Amazon',
    period: 'Batch 2025–26',
    alt: 'RCPIT congratulations poster for a Batch 2025–26 Computer Engineering student placed at Amazon with a 6 LPA offer.',
  },
  {
    id: 'tech-expo-iitg',
    image: '/assets/achievements/achievement-tech-expo-iitg.png',
    category: 'National Competition',
    headline: '₹65,000 Cash Prize + Trophy',
    organisation: 'Winners, Tech Expo 2025 — IIT Guwahati',
    period: 'Among 2248 teams nationwide',
    alt: 'RCPIT Electrical Engineering team Yukti-Setu holding the trophy and prize cheque as winners of Tech Expo 2025 at IIT Guwahati, among 2248 teams nationwide.',
  },
];
