import { WheelSlice } from '../types/roleta';

interface RevealModalProps {
  winner: WheelSlice | null;
  onClose: () => void;
  onSpinAgain?: () => void;
}

export function RevealModal({ winner }: RevealModalProps) {
  if (!winner) return null;
  return null;
}
