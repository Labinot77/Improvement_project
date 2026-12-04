"use client";

import { motion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import { useReducedMotionPref } from "@/lib/motionPref";

// Number that springs up to its value
export function CountUp({ value }: { value: number }) {
  const spring = useSpring(0, { stiffness: 60, damping: 18 });
  const shown = useTransform(spring, (v) => Math.round(v));
  const reduced = useReducedMotionPref();

  useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [value, spring, reduced]);

  return <motion.span className="tabular-nums">{shown}</motion.span>;
}
