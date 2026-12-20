// Server-safe: page.tsx inlines this so the decision is made before first paint.
/** Runs before first paint (consumed by Cinema.tsx): decides whether the titles play this visit. */
export const titlesBootScript = `(function(){try{var d=document.documentElement;if(matchMedia('(prefers-reduced-motion: reduce)').matches||sessionStorage.getItem('im-titles')||location.hash){d.dataset.titles='done';return}d.dataset.titles='running';sessionStorage.setItem('im-titles','1')}catch(e){}})();`;
