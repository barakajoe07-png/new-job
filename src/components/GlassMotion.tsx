import React from 'react';
import { motion } from 'motion/react';

export const WarmAmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden print:hidden bg-gradient-to-br from-[#FCF9F2] via-[#F7EFE0] to-[#EFE2CC]"
    >
      {/* Top-right sunlit saffron glow */}
      <div className="ambient-drift-slow absolute -top-28 -right-24 w-[540px] h-[540px] rounded-full bg-[#FDE047]/35 blur-[110px]" />
      {/* Mid-left warm roasted amber depth */}
      <div className="ambient-drift-reverse absolute top-[36%] -left-32 w-[480px] h-[480px] rounded-full bg-[#F59E0B]/20 blur-[120px]" />
      {/* Bottom-right rich espresso-cocoa depth */}
      <div className="ambient-drift-slow absolute -bottom-32 right-[18%] w-[560px] h-[560px] rounded-full bg-[#5C3A21]/14 blur-[130px]" />
    </div>
  );
};

interface GlassRevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export const GlassReveal: React.FC<GlassRevealProps> = ({
  children,
  delay = 0,
  className = '',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
