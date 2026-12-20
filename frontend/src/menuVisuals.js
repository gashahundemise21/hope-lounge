import { CakeSlice, Coffee, CupSoda, Egg, UtensilsCrossed } from 'lucide-react';

// Artwork for categories and items that don't have a photo yet, matched by name.
const VISUALS = [
    { match: /juice|smoothie|cold|soda|drink/i, Icon: CupSoda, tint: 'from-lime-100 to-emerald-50 text-emerald-600' },
    { match: /coffee|tea|buna|hot/i, Icon: Coffee, tint: 'from-amber-100 to-orange-50 text-amber-700' },
    { match: /breakfast|egg|morning/i, Icon: Egg, tint: 'from-yellow-100 to-amber-50 text-yellow-700' },
    { match: /dessert|cake|pastr|bakery|sweet/i, Icon: CakeSlice, tint: 'from-rose-100 to-pink-50 text-rose-600' },
    { match: /main|food|lunch|dinner|course/i, Icon: UtensilsCrossed, tint: 'from-orange-100 to-red-50 text-orange-700' },
];
const FALLBACK = { Icon: Coffee, tint: 'from-amber-100 to-orange-50 text-amber-700' };

export const getCategoryVisual = (name = '') => VISUALS.find((v) => v.match.test(name)) || FALLBACK;
