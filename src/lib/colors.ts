export const ACCENT_COLORS = [
  'slate-400', 'slate-500', 'slate-600',
  'red-400', 'red-500', 'red-600',
  'orange-400', 'orange-500', 'orange-600',
  'amber-400', 'amber-500', 'amber-600',
  'yellow-400', 'yellow-500', 'yellow-600',
  'lime-400', 'lime-500', 'lime-600',
  'green-400', 'green-500', 'green-600',
  'emerald-400', 'emerald-500', 'emerald-600',
  'teal-400', 'teal-500', 'teal-600',
  'cyan-400', 'cyan-500', 'cyan-600',
  'sky-400', 'sky-500', 'sky-600',
  'blue-400', 'blue-500', 'blue-600',
  'indigo-400', 'indigo-500', 'indigo-600',
  'violet-400', 'violet-500', 'violet-600',
  'purple-400', 'purple-500', 'purple-600',
  'fuchsia-400', 'fuchsia-500', 'fuchsia-600',
  'pink-400', 'pink-500'
];

export const getAccentClasses = (color: string) => {
  switch(color) {
    case 'slate-400': return 'text-slate-400 border-slate-400 bg-slate-400 ring-slate-400';
    case 'slate-500': return 'text-slate-500 border-slate-500 bg-slate-500 ring-slate-500';
    case 'slate-600': return 'text-slate-600 border-slate-600 bg-slate-600 ring-slate-600';
    case 'red-400': return 'text-red-400 border-red-400 bg-red-400 ring-red-400';
    case 'red-500': return 'text-red-500 border-red-500 bg-red-500 ring-red-500';
    case 'red-600': return 'text-red-600 border-red-600 bg-red-600 ring-red-600';
    case 'orange-400': return 'text-orange-400 border-orange-400 bg-orange-400 ring-orange-400';
    case 'orange-500': return 'text-orange-500 border-orange-500 bg-orange-500 ring-orange-500';
    case 'orange-600': return 'text-orange-600 border-orange-600 bg-orange-600 ring-orange-600';
    case 'amber-400': return 'text-amber-400 border-amber-400 bg-amber-400 ring-amber-400';
    case 'amber-500': return 'text-amber-500 border-amber-500 bg-amber-500 ring-amber-500';
    case 'amber-600': return 'text-amber-600 border-amber-600 bg-amber-600 ring-amber-600';
    case 'yellow-400': return 'text-yellow-400 border-yellow-400 bg-yellow-400 ring-yellow-400';
    case 'yellow-500': return 'text-yellow-500 border-yellow-500 bg-yellow-500 ring-yellow-500';
    case 'yellow-600': return 'text-yellow-600 border-yellow-600 bg-yellow-600 ring-yellow-600';
    case 'lime-400': return 'text-lime-400 border-lime-400 bg-lime-400 ring-lime-400';
    case 'lime-500': return 'text-lime-500 border-lime-500 bg-lime-500 ring-lime-500';
    case 'lime-600': return 'text-lime-600 border-lime-600 bg-lime-600 ring-lime-600';
    case 'green-400': return 'text-green-400 border-green-400 bg-green-400 ring-green-400';
    case 'green-500': return 'text-green-500 border-green-500 bg-green-500 ring-green-500';
    case 'green-600': return 'text-green-600 border-green-600 bg-green-600 ring-green-600';
    case 'emerald-400': return 'text-emerald-400 border-emerald-400 bg-emerald-400 ring-emerald-400';
    case 'emerald-500': return 'text-emerald-500 border-emerald-500 bg-emerald-500 ring-emerald-500';
    case 'emerald-600': return 'text-emerald-600 border-emerald-600 bg-emerald-600 ring-emerald-600';
    case 'teal-400': return 'text-teal-400 border-teal-400 bg-teal-400 ring-teal-400';
    case 'teal-500': return 'text-teal-500 border-teal-500 bg-teal-500 ring-teal-500';
    case 'teal-600': return 'text-teal-600 border-teal-600 bg-teal-600 ring-teal-600';
    case 'cyan-400': return 'text-cyan-400 border-cyan-400 bg-cyan-400 ring-cyan-400';
    case 'cyan-500': return 'text-cyan-500 border-cyan-500 bg-cyan-500 ring-cyan-500';
    case 'cyan-600': return 'text-cyan-600 border-cyan-600 bg-cyan-600 ring-cyan-600';
    case 'sky-400': return 'text-sky-400 border-sky-400 bg-sky-400 ring-sky-400';
    case 'sky-500': return 'text-sky-500 border-sky-500 bg-sky-500 ring-sky-500';
    case 'sky-600': return 'text-sky-600 border-sky-600 bg-sky-600 ring-sky-600';
    case 'blue-400': return 'text-blue-400 border-blue-400 bg-blue-400 ring-blue-400';
    case 'blue-500': return 'text-blue-500 border-blue-500 bg-blue-500 ring-blue-500';
    case 'blue-600': return 'text-blue-600 border-blue-600 bg-blue-600 ring-blue-600';
    case 'indigo-400': return 'text-indigo-400 border-indigo-400 bg-indigo-400 ring-indigo-400';
    case 'indigo-500': return 'text-indigo-500 border-indigo-500 bg-indigo-500 ring-indigo-500';
    case 'indigo-600': return 'text-indigo-600 border-indigo-600 bg-indigo-600 ring-indigo-600';
    case 'violet-400': return 'text-violet-400 border-violet-400 bg-violet-400 ring-violet-400';
    case 'violet-500': return 'text-violet-500 border-violet-500 bg-violet-500 ring-violet-500';
    case 'violet-600': return 'text-violet-600 border-violet-600 bg-violet-600 ring-violet-600';
    case 'purple-400': return 'text-purple-400 border-purple-400 bg-purple-400 ring-purple-400';
    case 'purple-500': return 'text-purple-500 border-purple-500 bg-purple-500 ring-purple-500';
    case 'purple-600': return 'text-purple-600 border-purple-600 bg-purple-600 ring-purple-600';
    case 'fuchsia-400': return 'text-fuchsia-400 border-fuchsia-400 bg-fuchsia-400 ring-fuchsia-400';
    case 'fuchsia-500': return 'text-fuchsia-500 border-fuchsia-500 bg-fuchsia-500 ring-fuchsia-500';
    case 'fuchsia-600': return 'text-fuchsia-600 border-fuchsia-600 bg-fuchsia-600 ring-fuchsia-600';
    case 'pink-400': return 'text-pink-400 border-pink-400 bg-pink-400 ring-pink-400';
    case 'pink-500': return 'text-pink-500 border-pink-500 bg-pink-500 ring-pink-500';
    default: return 'text-amber-500 border-amber-500 bg-amber-500 ring-amber-500';
  }
};
