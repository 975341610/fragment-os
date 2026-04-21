import { motion } from 'framer-motion';

export function DesktopBackground() {
  return (
    <>
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(120,130,140,0.18) 1px, transparent 1.2px)',
          backgroundSize: '22px 22px',
          backgroundPosition: '0 0'
        }}
      />
      <div className="absolute left-1/2 top-[48%] h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(139,221,60,0.15),transparent_68%)] blur-2xl" />
      {[...Array(10)].map((_, index) => (
        <motion.span
          key={index}
          className="absolute block rounded-full bg-white/60"
          style={{ width: 4 + (index % 3), height: 4 + (index % 3), left: `${8 + index * 9}%`, top: `${14 + (index % 5) * 14}%` }}
          animate={{ y: [0, -18 - (index % 4) * 5, 0], opacity: [0.12, 0.5, 0.12] }}
          transition={{ duration: 4 + index * 0.45, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </>
  );
}
